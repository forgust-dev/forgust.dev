// Records what the app asks a seeded instance for, on the pages of one pipeline, on the Smart View of one
// project and on the commit tree of another: run by scripts/gen-app-demo.sh in the Playwright image, with Forgust's web/ at /web
// and the output at /out.
//
//   node record.mjs <instance URL> <login> <password> <project path> <pipeline iid> <Smart View project path> <commit tree project path>

import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

const { chromium } = createRequire('/web/')('@playwright/test');
const { afternoon } = await import('./afternoon.mjs');
const [base, login, password, project, iid, smart, tree] = process.argv.slice(2);
const out = '/out';
const api = '/api/v1/';

const browser = await chromium.launch();
// it is the afternoon there: the tree tells today and yesterday apart, and seed-tree.py counts on it. The
// replay keeps this clock (shim.js), wherever and whenever it is watched
const zone = afternoon(new Date());
const context = await browser.newContext({
  baseURL: base,
  viewport: { width: 1360, height: 850 },
  timezoneId: zone.id,
});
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

// the commit tree, as it is for who was there this morning: the line above what is new since. Then each
// open merge request reviewed in its place, each row unfolded, what its links tell when they are pointed
// at, each block chosen, and the same as a list
const tid = (await (await context.request.get(`${api}projects/${encodeURIComponent(tree)}`)).json()).id;
const { commits, merge_requests } = await (
  await context.request.get(`${api}projects/${tid}/repository/graph?ref=main`)
).json();
const visited = Date.now() - 9 * 3_600_000;
const mergedAt = new Map(merge_requests.map((m) => [m.iid, Date.parse(m.merged_at)]));
const was = commits.find((c) => (mergedAt.get(c.merge_request) ?? c.committer.time * 1000) < visited);
if (!was) throw new Error(`${tree} has nothing older than this morning: was scripts/app-demo/seed-tree.py run?`);
const kept = { [`forgust.commits.seen.${tid}`]: JSON.stringify({ main: { now: { head: was.id, at: visited } } }) };
await context.addInitScript((all) => {
  for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value);
}, kept);
const treeView = `/${tree}/-/commits/main?view=tree`;
await visit(treeView);
await page.screenshot({ path: `${out}/recorded-tree.png`, fullPage: true });
const cards = page.getByRole('button', { name: /^Review !/ });
const open = await cards.evaluateAll((all) => all.map((b) => b.getAttribute('aria-label') ?? b.textContent));
if (open.length < 5) throw new Error(`${tree} has ${open.length} open merge requests in its tree`);
for (const name of open) {
  await page.getByRole('button', { name, exact: true }).click();
  await page.waitForTimeout(700);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}
const folds = page.locator('.flow-came button[aria-expanded=false]');
while (await folds.count()) {
  await folds.first().click();
  await page.waitForTimeout(700);
}
/** The links of the rows pointed at so far, by where they lead: each has the same card everywhere. */
const pointed = new Set();
async function pointAtRows() {
  for (const link of await page.locator('.flow-rows a[href]').all()) {
    const to = await link.getAttribute('href');
    if (pointed.has(to)) continue;
    pointed.add(to);
    // the card of the one before may be over this one
    await page.keyboard.press('Escape');
    // a title's link covers its row: its card is for its words
    const words = link.locator('> span');
    await ((await words.count()) ? words.first() : link).hover();
    await page.waitForTimeout(600);
  }
  await Promise.all(pending.splice(0));
}
await pointAtRows();
await visit(`/${tree}/-/commits/main?view=list`);
await pointAtRows();
const { all: parts } = await (
  await context.request.get(`${api}projects/${tid}/repository/graph/blocks?commits=${commits[0].id}`)
).json();
for (const { id } of parts) await visit(`${treeView}&block=${encodeURIComponent(id)}`);
// what its links lead to first: the map as each commit that changed it left it, the changes of each open
// one, its page, and the comparison
const { chapters } = await (await context.request.get(`${api}projects/${tid}/repository/map/history`)).json();
for (const { commit } of chapters) await visit(`/${tree}/-/smart_view?history=${commit}`);
for (const name of open) {
  const mr = `/${tree}/-/merge_requests/${name.match(/!(\d+)/)[1]}`;
  await visit(mr);
  await visit(`${mr}/diffs`);
}
await page.goto(treeView, { waitUntil: 'load' });
const compare = await page.getByRole('link', { name: 'Compare' }).first().getAttribute('href');
await visit(compare);
const clock = { at: Date.now(), offset: zone.offset };
await browser.close();

// nothing of the session leaves the instance
for (const answer of Object.values(answers))
  answer.body = answer.body.replace(/"csrf_token":"[^"]*"/g, '"csrf_token":"recorded"');

writeFileSync(`${out}/recording.json`, JSON.stringify({ clock, kept, pages, answers, missing: [...missing].sort() }));
for (const [path, body] of Object.entries(files)) {
  const to = `${out}/files${path.split('?')[0]}`;
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, body);
}
console.log(`${pages.length} pages, ${Object.keys(answers).length} answers, ${Object.keys(files).length} files`);
