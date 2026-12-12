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
const sharp = deps('sharp');

const [base, login, password, ...only] = process.argv.slice(2);
const out = '/out';
const P = 'acme/shop';

const browser = await chromium.launch();
const options = { baseURL: base, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 };
const context = await browser.newContext(options);
// for the pages of someone signed out
const anonymous = await browser.newContext(options);
const signedIn = await context.request.post('/api/v1/auth/login', { data: { login, password } });
if (!signedIn.ok()) throw new Error(`sign-in as ${login}: ${signedIn.status()} (is the instance seeded?)`);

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

// name, path (or what finds it), signed out: the landing page's (app/(home)/page.tsx) and the docs'
// (<Screenshot name=...> in content/docs)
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
];

const unknown = only.filter((name) => !SHOTS.some(([n]) => n === name));
if (unknown.length) throw new Error(`no such shot: ${unknown.join(', ')}`);

for (const [name, where, { signedOut = false } = {}] of SHOTS) {
  if (only.length && !only.includes(name)) continue;
  const path = typeof where === 'function' ? await where() : where;
  for (const scheme of ['light', 'dark']) {
    const page = await (signedOut ? anonymous : context).newPage();
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`/${path}`);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot({ animations: 'disabled' });
    await page.close();
    await sharp(png).webp({ lossless: true, effort: 6 }).toFile(`${out}/${name}-${scheme}.webp`);
    console.log(`${name}-${scheme}.webp from /${path}`);
  }
}
await browser.close();
