// The site's screenshots of the app, light and dark, from a seeded instance: run by
// scripts/gen-screenshots.sh in the Playwright image, with playwright and sharp installed in
// /tmp/deps and public/screenshots at /out.
//
//   node screenshots.mjs <instance URL> <login> <password> [name...]
//
// Writes /out/<name>-light.webp and <name>-dark.webp, lossless, at 1440×900 and 1.5× (the size
// components/logo.tsx gives them): every shot of SHOTS, or only those named.

import { createRequire } from 'node:module';

const deps = createRequire('/tmp/deps/');
const { chromium } = deps('playwright');
const { afternoon } = await import('./afternoon.mjs');
const sharp = deps('sharp');

const [base, login, password, ...only] = process.argv.slice(2);
const out = '/out';
const P = 'acme/shop';
/** The project of scripts/app-demo/seed-tree.py, whose commits make a tree. */
const TREE = 'acme/checkout';

const browser = await chromium.launch();
// the commit tree tells today and yesterday apart: a day with most of it behind
const { id: timezoneId } = afternoon(new Date());
const options = { baseURL: base, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, timezoneId };
const context = await browser.newContext(options);
// for the pages of someone signed out
const anonymous = await browser.newContext(options);
// for the pages of the admin area: the seed's administrator, with the same password
const admin = await browser.newContext(options);

async function signIn(who, as) {
  const r = await who.request.post('/api/v1/auth/login', { data: { login: as, password } });
  if (!r.ok()) throw new Error(`sign-in as ${as}: ${r.status()} (is the instance seeded?)`);
}
await signIn(context, login);

async function api(path) {
  const r = await context.request.get(`/api/v1${path}`);
  if (!r.ok()) throw new Error(`GET ${path}: ${r.status()}`);
  return r.json();
}

/** The merge request of the shots, from what deploy/seed.py made: looked for once, by the first shot that needs it. */
let subject;
async function mergeRequest() {
  subject ??= (async () => {
    const project = await api(`/resolve?path=${encodeURIComponent(P)}`);
    const mrs = await api(`/projects/${project.id}/merge_requests?state=opened`);
    const mr = mrs.find((m) => /discount/i.test(m.title)) ?? mrs[0];
    if (!mr) throw new Error(`no open merge request in ${P}: is the instance seeded?`);
    return mr.iid;
  })();
  return subject;
}

/** The project's id, looked for once. */
let projectId;
async function project() {
  projectId ??= api(`/resolve?path=${encodeURIComponent(P)}`).then((p) => p.id);
  return projectId;
}

/** The issue of the shots: the one deploy/seed.py gives a due date and a discussion. */
async function issue() {
  const { issues } = await api(`/projects/${await project()}/issues?state=opened`);
  const found = issues.find((i) => /discount codes at checkout/i.test(i.title)) ?? issues[0];
  if (!found) throw new Error(`no open issue in ${P}: is the instance seeded?`);
  return found.iid;
}

/** The pipeline of the CI shots: of the latest pipelines of main (not a child), the one with the widest graph. */
let ciSubject;
async function pipeline() {
  ciSubject ??= (async () => {
    const id = await project();
    const main = (await api(`/projects/${id}/pipelines`)).filter(
      (p) => p.ref === 'main' && p.parent_iid == null && p.status !== 'canceled',
    );
    if (!main.length) throw new Error(`no pipeline of main in ${P}: is the instance seeded?`);
    const widest = main.slice(0, 10).reduce((a, b) => (b.columns.length > a.columns.length ? b : a));
    return api(`/projects/${id}/pipelines/${widest.iid}`);
  })();
  return ciSubject;
}

/** Its longest successful job: the most phases on the job page. */
async function job() {
  const jobs = (await pipeline()).jobs.filter((j) => !j.retried && j.status === 'success');
  if (!jobs.length) throw new Error('no successful job in the pipeline of the CI shots');
  return jobs.reduce((a, b) => ((b.duration ?? 0) > (a.duration ?? 0) ? b : a)).id;
}

/** A merge request old enough to be in production (deploy/seed.py with SEED_HISTORY=1). */
async function merged() {
  const mrs = await api(`/projects/${await project()}/merge_requests?state=merged&per_page=100`);
  const found = mrs.find((m) => m.title === 'Compute the total once');
  if (!found) throw new Error(`no merge request of the history in ${P}: was it seeded with SEED_HISTORY=1?`);
  return found.iid;
}

/** The first container image of the project. */
async function image() {
  const { repositories } = await api(`/projects/${await project()}/registry`);
  if (!repositories.length) throw new Error(`no container image in ${P}: is the instance seeded?`);
  return repositories[0].id;
}

/** The first Python package of the project. */
async function pythonPackage() {
  const [found] = await api(`/projects/${await project()}/packages`);
  if (!found) throw new Error(`no package in ${P}: is the instance seeded?`);
  return found.id;
}

/** A sign-in provider, which the seeded instance has none of: the page only asks for its name. */
const withProvider = (page) =>
  page.route('**/api/v1/auth/providers', (route) =>
    route.fulfill({ json: [{ name: 'company', display_name: 'Company SSO' }] }),
  );

/** An account with its second factors: the app and a security key are on, as on an instance served over https. */
const withKeys = async (page) => {
  const at = (days) => new Date(Date.now() - days * 86_400_000).toISOString();
  const key = (id, kind, name, added, used) => ({ id, kind, name, created_at: at(added), last_used_at: at(used) });
  // a browser has none of this on plain http, as the seeded instance is
  await page.addInitScript(() => {
    window.PublicKeyCredential ??= class {};
    if (!navigator.credentials) Object.defineProperty(navigator, 'credentials', { value: {} });
  });
  await page.route(/\/api\/v1\/(session|user)$/, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/"(two_factor_enabled|totp_enabled)":false/g, '"$1":true');
    await route.fulfill({ response, body });
  });
  await page.route('**/api/v1/user/webauthn', (route) =>
    route.fulfill({
      json: {
        available: true,
        credentials: [key(1, 'security_key', 'YubiKey 5C', 40, 2), key(2, 'passkey', 'Laptop', 12, 0.1)],
      },
    }),
  );
  await page.route('**/api/v1/user/two_factor/recovery_codes', (route) => route.fulfill({ json: { remaining: 9 } }));
};

/** The instance's address on the page, as people have one: the seeded instance's is this machine's. */
const publicAddress = (page) =>
  page.evaluate(() => {
    const as = (text) => text.replaceAll(location.origin, 'https://git.example.com');
    for (const input of document.querySelectorAll('input')) input.value = as(input.value);
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) texts.currentNode.data = as(texts.currentNode.data);
  });

// The landing page's shots (app/(home)/page.tsx) and the docs' (<Screenshot name=...> in content/docs): name, path (or
// what finds it), then `signedOut`, `asAdmin` (as the administrator), `open` (the folded part to open), `click` (the
// button to click), `before` and `after` (what to do before the page loads, and once it shows)
const SHOTS = [
  ['code', P],
  ['merge-request', async () => `${P}/-/merge_requests/${await mergeRequest()}`],
  ['diff', async () => `${P}/-/merge_requests/${await mergeRequest()}/diffs`],
  ['issues', `${P}/-/issues`],
  ['security', `${P}/-/security`],
  ['analytics-health', `${P}/-/analytics?days=30`],
  ['analytics', `${P}/-/analytics/ci?days=30`],
  // the first administrator (content/docs/deployment/docker-compose.mdx): the form shows whatever the
  // instance, with a token as the server prints one
  ['setup', 'setup?token=q8Jx2Vf0LmR4tYp7NcKs1wHd', { signedOut: true }],
  // content/docs/getting-started/first-steps.mdx
  ['new-project', 'new/project'],
  // content/docs/ci-cd
  ['pipelines', `${P}/-/pipelines`],
  ['pipeline', async () => `${P}/-/pipelines/${(await pipeline()).iid}`],
  ['job', async () => `${P}/-/jobs/${await job()}`],
  ['environments', `${P}/-/environments`],
  ['workflow-check', `${P}/-/pipelines/lint`],
  ['registry-image', async () => `${P}/-/container_registry/${await image()}`],
  ['package', async () => `${P}/-/python_packages/${await pythonPackage()}`],
  // content/docs/configuration
  ['sign-in', 'login', { signedOut: true, before: withProvider }],
  ['admin-settings', 'admin/settings', { asAdmin: true, before: withProvider }],
  ['admin-storage', 'admin/storage', { asAdmin: true }],
  ['admin-health', 'admin/health', { asAdmin: true }],
  ['code-search', 'search?scope=code&q=price&lang=Python'],
  // content/docs/guides
  ['home', ''],
  ['issue', async () => `${P}/-/issues/${await issue()}`],
  ['members', `${P}/-/members`],
  ['protected-branches', `${P}/-/settings/repository#protected-branches`, { asAdmin: true }],
  ['merge-settings', `${P}/-/settings/merge_requests`, { asAdmin: true }],
  ['notification-settings', 'profile/notifications'],
  ['smart-view', 'acme/platform/marketplace/-/smart_view'],
  ['releases', `${P}/-/releases`],
  ['commits', `${TREE}/-/commits/main?view=list`],
  ['commits-tree', `${TREE}/-/commits/main?view=tree`],
  ['compare', `${TREE}/-/compare/v1.4.0...main`],
  ['merged', async () => `${P}/-/merge_requests/${await merged()}`],
  // content/docs/integrations/importing.mdx
  ['import', 'import'],
  // content/docs/integrations
  ['webhooks', `${P}/-/settings/integrations`, { asAdmin: true, click: 'Add a webhook' }],
  ['assistants', 'profile/assistants', { after: publicAddress }],
  // content/docs/security
  ['two-factor', 'profile/security', { before: withKeys }],
  ['access-token', 'profile/tokens', { click: 'Create a token' }],
  ['audit-log', 'admin/audit', { asAdmin: true }],
  // content/docs/ci-cd/packages.mdx, content/docs/security/tokens.mdx
  ['machine-access', `${P}/-/settings/machine_access?give=pull_packages`],
];

const unknown = only.filter((name) => !SHOTS.some(([n]) => n === name));
if (unknown.length) throw new Error(`no such shot: ${unknown.join(', ')}`);

const wanted = SHOTS.filter(([name]) => !only.length || only.includes(name));
if (wanted.some(([, , { asAdmin } = {}]) => asAdmin)) await signIn(admin, 'root');

for (const [name, where, { signedOut = false, asAdmin = false, open, click, after, before } = {}] of wanted) {
  const path = typeof where === 'function' ? await where() : where;
  for (const scheme of ['light', 'dark']) {
    const page = await (signedOut ? anonymous : asAdmin ? admin : context).newPage();
    if (before) await before(page);
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`/${path}`);
    await page.waitForLoadState('networkidle');
    // a folded part of the page the shot is for
    if (open) await page.locator('summary', { hasText: open }).first().click();
    // a window the shot is for
    if (click) await page.getByRole('button', { name: click }).first().click();
    await page.evaluate(() => document.fonts.ready);
    if (after) await after(page);
    const png = await page.screenshot({ animations: 'disabled' });
    await page.close();
    await sharp(png).webp({ lossless: true, effort: 6 }).toFile(`${out}/${name}-${scheme}.webp`);
    console.log(`${name}-${scheme}.webp from /${path}`);
  }
}
await browser.close();
