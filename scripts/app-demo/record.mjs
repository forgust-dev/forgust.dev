// Records what the app asks a seeded instance for, on the pages of one pipeline: run by
// scripts/gen-app-demo.sh in the Playwright image, with Forgust's web/ at /web and the output at /out.
//
//   node record.mjs <instance URL> <login> <password> <project path> <pipeline iid>

import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

const { chromium } = createRequire('/web/')('@playwright/test');
const [base, login, password, project, iid] = process.argv.slice(2);
const out = '/out';
const api = '/api/v1/';

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: base, viewport: { width: 1360, height: 850 } });
const signedIn = await context.request.post(`${api}auth/login`, { data: { login, password } });
if (!signedIn.ok()) throw new Error(`sign-in as ${login}: ${signedIn.status()}`);

/** `GET /api/v1/…` → its answer. */
const answers = {};
/** Files the pages show that are not the app's own: avatars, the highlighting stylesheet. */
const files = {};
const pending = [];
const page = await context.newPage();
page.on('response', (response) => {
  const request = response.request();
  const url = new URL(response.url());
  if (url.origin !== new URL(base).origin || request.method() !== 'GET') return;
  const path = url.pathname + url.search;
  // the stream of live events never ends: the recording has none
  if (url.pathname === `${api}events`) return;
  const isApi = url.pathname.startsWith(api) && request.resourceType() !== 'stylesheet';
  const isFile =
    !isApi && ['image', 'stylesheet'].includes(request.resourceType()) && !url.pathname.startsWith('/assets/');
  if (!isApi && !isFile) return;
  pending.push(
    response.body().then(
      (body) => {
        if (isApi)
          answers[`GET ${path}`] = {
            status: response.status(),
            type: response.headers()['content-type'] ?? '',
            body: body.toString('utf8'),
          };
        else if (response.ok()) files[path] = body;
      },
      () => {},
    ),
  );
});

const pages = [];
async function visit(path) {
  pages.push(path);
  await page.goto(path, { waitUntil: 'load' });
  // the stream of events keeps the network busy: what a page asks for, it asks at once
  await page.waitForTimeout(2500);
  // and what it asks for only when opened: the tests of a pipeline
  const more = page.getByRole('button', { name: 'Show all tests' });
  if (await more.count()) {
    await more.first().click();
    await page.waitForTimeout(1500);
  }
  await Promise.all(pending.splice(0));
}

const web = `/${project}`;
const pid = (await (await context.request.get(`${api}projects/${encodeURIComponent(project)}`)).json()).id;
const pipeline = async (n) => (await context.request.get(`${api}projects/${pid}/pipelines/${n}`)).json();

await visit(`${web}/-/pipelines/${iid}`);
await page.screenshot({ path: `${out}/recorded.png` });
// its jobs on one clock, the Timeline tab
await visit(`${web}/-/pipelines/${iid}?view=timeline`);
const main = await pipeline(iid);
for (const job of main.jobs) await visit(`${web}/-/jobs/${job.id}`);
// the pipelines it started, and the list it is in
for (const n of main.jobs.map((job) => job.downstream?.iid).filter(Boolean)) {
  await visit(`${web}/-/pipelines/${n}`);
  await visit(`${web}/-/pipelines/${n}?view=timeline`);
  for (const job of (await pipeline(n)).jobs) await visit(`${web}/-/jobs/${job.id}`);
}
await visit(`${web}/-/pipelines`);
await browser.close();

// nothing of the session leaves the instance
for (const answer of Object.values(answers))
  answer.body = answer.body.replace(/"csrf_token":"[^"]*"/g, '"csrf_token":"recorded"');

writeFileSync(`${out}/recording.json`, JSON.stringify({ pages, answers }));
for (const [path, body] of Object.entries(files)) {
  const to = `${out}/files${path.split('?')[0]}`;
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, body);
}
console.log(`${pages.length} pages, ${Object.keys(answers).length} answers, ${Object.keys(files).length} files`);
