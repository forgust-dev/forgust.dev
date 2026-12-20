// Records what the app asks a seeded instance for, on the pages of one pipeline and on the Smart View
// of one project: run by scripts/gen-app-demo.sh in the Playwright image, with Forgust's web/ at /web
// and the output at /out.
//
//   node record.mjs <instance URL> <login> <password> <project path> <pipeline iid> <Smart View project path>

import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

const { chromium } = createRequire('/web/')('@playwright/test');
const [base, login, password, project, iid, smart] = process.argv.slice(2);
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
/** Those the instance has not either (the avatar of who set none: the app shows their initial). */
const missing = new Set();
const pending = [];
const page = await context.newPage();
page.on('response', (response) => {
  const request = response.request();
  const url = new URL(response.url());
  if (url.origin !== new URL(base).origin || request.method() !== 'GET') return;
  const path = url.pathname + url.search;
  // the stream of live events never ends: the recording has none
  if (url.pathname === `${api}events`) return;
  const isApi = url.pathname.startsWith(api) && !['stylesheet', 'image'].includes(request.resourceType());
  const isImage = request.resourceType() === 'image';
  const isFile =
    (isImage || (!isApi && request.resourceType() === 'stylesheet')) && !url.pathname.startsWith('/assets/');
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
        else missing.add(url.pathname);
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

// the Smart View: its main parts, all its blocks, each block chosen, the map as each commit left it,
// the blocks to share and what a block's change reaches. Each is a state of its address, which asks
// the instance for what that state shows
const sid = (await (await context.request.get(`${api}projects/${encodeURIComponent(smart)}`)).json()).id;
const map = `${api}projects/${sid}/repository/map`;
// the server maps the repository after the seed turned the Smart View on: its map, once made
let view;
for (let tries = 0; ; tries++) {
  view = await (await context.request.get(map)).json();
  if (view.run?.state === 'failed') throw new Error(`the Smart View of ${smart}: ${view.run.error}`);
  if (view.map && view.run?.state !== 'pending') break;
  if (tries === 120) throw new Error(`the Smart View of ${smart} has no map after 10 minutes`);
  await page.waitForTimeout(5000);
}
const smartView = `/${smart}/-/smart_view`;
const blocks = view.map.blocks.map((b) => encodeURIComponent(b.id));
await visit(smartView);
await page.screenshot({ path: `${out}/recorded-smart-view.png` });
await visit(`${smartView}?view=all`);
for (const id of blocks) await visit(`${smartView}?view=all&block=${id}`);
for (const part of view.map.parts?.parts ?? [])
  if (part.blocks.length) await visit(`${smartView}?view=parts&block=${encodeURIComponent(part.blocks[0])}`);
const history = await (await context.request.get(`${map}/history`)).json();
for (const chapter of history.chapters) await visit(`${smartView}?view=all&history=${chapter.commit}`);
await visit(`${smartView}?view=all&share=1`);
if (blocks.length) await visit(`${smartView}?view=all&block=${blocks[0]}&impact=1`);
await browser.close();

// nothing of the session leaves the instance
for (const answer of Object.values(answers))
  answer.body = answer.body.replace(/"csrf_token":"[^"]*"/g, '"csrf_token":"recorded"');

writeFileSync(`${out}/recording.json`, JSON.stringify({ pages, answers, missing: [...missing].sort() }));
for (const [path, body] of Object.entries(files)) {
  const to = `${out}/files${path.split('?')[0]}`;
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, body);
}
console.log(`${pages.length} pages, ${Object.keys(answers).length} answers, ${Object.keys(files).length} files`);
