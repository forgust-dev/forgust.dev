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
const context = await browser.newContext({
  baseURL: base,
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1.5,
});
const signedIn = await context.request.post('/api/v1/auth/login', { data: { login, password } });
if (!signedIn.ok()) throw new Error(`sign-in as ${login}: ${signedIn.status()} (is the instance seeded?)`);

async function api(path) {
  const r = await context.request.get(`/api/v1${path}`);
  if (!r.ok()) throw new Error(`GET ${path}: ${r.status()}`);
  return r.json();
}

/** The subjects, from what deploy/seed.py made. */
const project = await api(`/resolve?path=${encodeURIComponent(P)}`);
const mrs = await api(`/projects/${project.id}/merge_requests?state=opened`);
const mr = mrs.find((m) => /discount/i.test(m.title)) ?? mrs[0];
if (!mr) throw new Error(`no open merge request in ${P}: is the instance seeded?`);

// name, path: those the site shows (app/(home)/page.tsx)
const SHOTS = [
  ['code', P],
  ['merge-request', `${P}/-/merge_requests/${mr.iid}`],
  ['diff', `${P}/-/merge_requests/${mr.iid}/diffs`],
  ['issues', `${P}/-/issues`],
  ['security', `${P}/-/security`],
  ['analytics-health', `${P}/-/analytics?days=30`],
  ['analytics', `${P}/-/analytics/ci?days=30`],
];

const unknown = only.filter((name) => !SHOTS.some(([n]) => n === name));
if (unknown.length) throw new Error(`no such shot: ${unknown.join(', ')}`);

for (const [name, path] of SHOTS) {
  if (only.length && !only.includes(name)) continue;
  for (const scheme of ['light', 'dark']) {
    const page = await context.newPage();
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
