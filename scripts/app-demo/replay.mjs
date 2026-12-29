// Opens every recorded page of the built recording in a browser, as the landing page's frame does:
// fails if a page asks for what was not recorded or breaks, and lists the files the pages load, so
// that scripts/gen-app-demo.sh publishes only those. Run in the Playwright image, the build at /demo.
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';

const { chromium } = createRequire('/web/')('@playwright/test');
const root = '/demo';
const base = '/app-demo/';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
};

const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const file = path.startsWith(base) ? join(root, normalize(path.slice(base.length))) : null;
  if (!file?.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const origin = `http://127.0.0.1:${server.address().port}`;

const { pages, missing = [] } = JSON.parse(readFileSync(join(root, 'recording.json'), 'utf8'));
/** What the instance did not have either: the avatar of who set none, whose initial the app shows. */
const absent = new Set(missing);
const browser = await chromium.launch();
// far from where it was recorded: the clock of the recording holds there too
const page = await browser.newPage({ viewport: { width: 1360, height: 850 }, timezoneId: 'Asia/Tokyo' });
const used = new Set();
const problems = [];
page.on('response', (response) => {
  const url = new URL(response.url());
  if (url.origin !== origin) return;
  if (response.ok() && url.pathname.startsWith(base)) used.add(url.pathname.slice(base.length));
  else if (!response.ok() && !(response.status() === 404 && absent.has(url.pathname)))
    problems.push(`${response.status()} ${url.pathname}`);
});
page.on('console', (message) => {
  const at = message.location().url;
  // the browser says so of each of those files: the response above has told it already
  if (at && absent.has(new URL(at).pathname)) return;
  if (message.text().startsWith('[recording]') || message.type() === 'error') problems.push(message.text());
});
page.on('pageerror', (error) => problems.push(String(error)));

/** Opens the app on a recorded page, as the landing page's frame does: a load of its own. Another
 *  `#page` of the same address would only change its hash, which the app reads once, at its start. */
async function open(path) {
  await page.goto('about:blank');
  await page.goto(`${origin}${base}index.html#${encodeURIComponent(path)}`, { waitUntil: 'load' });
}

for (const [index, path] of pages.entries()) {
  await open(path);
  await page.waitForTimeout(1500);
  if (await page.getByText('Page not found').count()) problems.push(`${path}: not found`);
  if (index < 2) await page.screenshot({ path: `/shots/replay-${index}.png` });
}
// and from page to page inside the app, as a visitor goes: the Jobs tab of the first pipeline
await open(pages[0]);
await page.getByRole('link', { name: /^Jobs/ }).first().click();
await page.waitForTimeout(1500);
await page.screenshot({ path: '/shots/replay-jobs.png' });
// and its Timeline tab: a link the shim turns away says what is missing
await page
  .getByRole('link', { name: /^Timeline/ })
  .first()
  .click();
await page.waitForTimeout(1500);
if (await page.getByText('This page is not in the recording').count())
  problems.push('the Timeline tab is not in the recording');
await page.screenshot({ path: '/shots/replay-timeline.png' });
// the Smart View as a visitor opens it: its first page, then a block of the whole map chosen by a click
const smartView = pages.find((path) => path.endsWith('/-/smart_view'));
if (!smartView) problems.push('no Smart View in the recording');
else {
  await open(smartView);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: '/shots/replay-smart-view.png' });
  // where the landing page opens it: a main part chosen by a click
  const part = page.locator('button.part-card').first();
  await part.waitFor({ timeout: 30_000 }).catch(() => {});
  if (!(await part.count())) problems.push('the Smart View draws no main part');
  else {
    await part.click();
    await page.waitForTimeout(1500);
    if (!(await page.locator('aside.smart-panel').count()))
      problems.push('a main part of the Smart View opens no panel');
    if (await page.getByText('This page is not in the recording').count())
      problems.push('a main part of the Smart View is not in the recording');
  }
  await open(`${smartView}?view=all`);
  // its map is laid out once its code (the graph, its layout) has loaded: slower than a page
  const block = page.locator('button.smart-card').first();
  await block.waitFor({ timeout: 30_000 }).catch(() => {});
  if (!(await block.count())) {
    problems.push('the Smart View draws no block');
    await page.screenshot({ path: '/shots/replay-smart-view-all.png', fullPage: true });
    writeFileSync('/shots/replay-smart-view-all.html', await page.content());
  } else {
    await block.click();
    await page.waitForTimeout(1500);
    if (!(await page.locator('aside.smart-panel').count())) problems.push('a block of the Smart View opens no panel');
    await page.screenshot({ path: '/shots/replay-smart-view-block.png' });
  }
}
// the commit tree: today and yesterday as they were, a card for what is pointed at, one reviewed in its place
const treeView = pages.find((path) => path.endsWith('/-/commits/main?view=tree'));
if (!treeView) problems.push('no commit tree in the recording');
else {
  await open(treeView);
  await page
    .locator('.flow-next')
    .first()
    .waitFor({ timeout: 30_000 })
    .catch(() => {});
  await page.waitForTimeout(1500);
  await page.screenshot({ path: '/shots/replay-tree.png' });
  for (const [what, row] of [
    ['open merge request', '.flow-next'],
    ['push to an open branch', '.flow-push'],
    ['two that cannot both land', '.flow-clash'],
    ['line above what is new or in production', '.flow-mark'],
    ['merge request that was squashed', '.flow-fold:has-text("squashed")'],
    ['commit that changed the map', '.flow-map'],
  ])
    if (!(await page.locator(row).count())) problems.push(`the commit tree draws no ${what}`);
  // what is pointed at tells more: a title by its words, whose link covers the row
  for (const [what, link] of [
    ['merge request', '.flow-came .flow-name[href*="/merge_requests/"] > span'],
    ['commit', '.flow-came .flow-name[href*="/commit/"] > span'],
    ['person', '.flow-came .user-link'],
    ['branch', '.flow-head .ref-chip > span'],
  ]) {
    await page.keyboard.press('Escape');
    await page.locator(link).first().hover();
    await page.waitForTimeout(800);
    if (!(await page.locator('.hover-card-title').count())) problems.push(`no card for a ${what} of the commit tree`);
    if (what === 'merge request') await page.screenshot({ path: '/shots/replay-tree-hover.png' });
  }
  const review = page.getByRole('button', { name: /^Review !/ });
  await review.last().click();
  await page.waitForTimeout(1000);
  if (!(await page.locator('.flow-files').count())) problems.push('a merge request of the commit tree does not open');
  await page.screenshot({ path: '/shots/replay-tree-card.png' });
  await page.getByRole('link', { name: 'Open the changes' }).click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /Back to where you were/ }).click();
  await page
    .locator('.flow-next')
    .first()
    .waitFor({ timeout: 30_000 })
    .catch(() => problems.push('no way back to the commit tree'));
}
// the address of the frame is still the recording's file: a reload finds it again
if (new URL(page.url()).pathname !== `${base}index.html`) problems.push(`the app moved its frame to ${page.url()}`);
// the bars of the app are hidden (shim.js): only the page shows
if (await page.locator('.topbar, .sidebar').locator('visible=true').count()) problems.push('the bars of the app show');

await browser.close();
server.close();
writeFileSync('/shots/used.txt', `${[...used].sort().join('\n')}\n`);
if (problems.length > 0) {
  console.error([...new Set(problems)].join('\n'));
  process.exit(1);
}
console.log(`${pages.length} pages replayed, ${used.size} files used`);
