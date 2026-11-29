// Times how long each forge takes to show a page, in a real browser.
//
//   node measure.mjs <forge> [--probe] [--runs 30] [--only view,view] [--out results/<forge>.json]
//
// For each view: a full navigation to its address, signed in, the browser's cache warm, and the time
// from the start of the navigation until the text that view is opened for is on the page and a frame
// has been drawn with it. The same views and the same texts for every forge (views.mjs): a forge that
// renders on the server and one that fetches from its API are timed to the same point.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { forges } from './views.mjs';

const args = process.argv.slice(2);
const name = args[0];
const flag = (f, d) => (args.includes(f) ? (args[args.indexOf(f) + 1] ?? true) : d);
const probe = args.includes('--probe');
const runs = Number(flag('--runs', 30));
const warmup = 5;
const forge = forges[name];
if (!forge) throw new Error(`unknown forge ${name}: ${Object.keys(forges)}`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
// in the page, before any of its scripts: the moment every expected text is there, in an element
// that is drawn, then the next frame
await context.addInitScript(() => {
  /** Resolves `window.__shown` once every text of `want` is drawn; times count from `start`. */
  window.__watch = (want, start) => {
    window.__shown = undefined;
    /** The drawn elements with `text`; with `within`, only those on a line that reads `within`, whatever its markup. */
    const count = ({ text, within }) => {
      const found = document.evaluate(
        `//text()[contains(., ${JSON.stringify(text)})]`,
        document,
        null,
        XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
        null,
      );
      let n = 0;
      for (let i = 0; i < found.snapshotLength; i++) {
        const el = found.snapshotItem(i).parentElement;
        if (!el || el.closest('script, style, template, noscript') || !el.getClientRects().length) continue;
        if (within) {
          const line = within.replace(/\s/g, '');
          let up = el;
          let ok = false;
          for (let d = 0; d < 6 && up && up.textContent.length < 400; d++, up = up.parentElement)
            if (up.textContent.replace(/\s/g, '').includes(line)) ok = true;
          if (!ok) continue;
        }
        n++;
      }
      return n;
    };
    let done = false;
    let queued = false;
    const check = () => {
      queued = false;
      if (done || !document.body) return;
      if (!want.every((w) => count(w) >= (w.min ?? 1))) return;
      done = true;
      observer.disconnect();
      const there = performance.now();
      // what the server was asked for to get there: the document, and what scripts fetched (not
      // the static files, which the cache holds), each from the request sent to its last byte
      const asked = [
        ...(start === 0 ? performance.getEntriesByType('navigation') : []),
        ...performance
          .getEntriesByType('resource')
          .filter(
            (e) =>
              ['fetch', 'xmlhttprequest'].includes(e.initiatorType) && e.startTime >= start && e.responseEnd <= there,
          ),
      ]
        // a document still arriving when its top is drawn: counted up to that moment
        .map((e) => (e.responseEnd && e.responseEnd <= there ? e.responseEnd : there) - e.requestStart);
      requestAnimationFrame(() => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => {
          window.__shown = {
            shown: performance.now() - start,
            server: asked.reduce((a, b) => a + b, 0),
            slowest: Math.max(0, ...asked),
            requests: asked.length,
          };
        };
        channel.port2.postMessage(0);
      });
    };
    const observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      queueMicrotask(check);
    });
    observer.observe(document, { childList: true, subtree: true, characterData: true });
    addEventListener('DOMContentLoaded', check);
    addEventListener('load', check);
    check();
  };
  let want;
  try {
    want = JSON.parse(sessionStorage.getItem('__want') || 'null');
  } catch {}
  // a full load: watched from the first moment of the page
  if (want) window.__watch(want, 0);
});

const page = await context.newPage();
await forge.login(page);
const only = flag('--only', null);
const views = forge.views.filter((v) => !only || only.split(',').includes(v.name));

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
const summary = (samples) => {
  const of = (key) => samples.map((s) => s[key]).sort((a, b) => a - b);
  const shown = of('shown');
  return {
    shown_p50: pct(shown, 50),
    shown_p95: pct(shown, 95),
    shown_min: shown[0],
    shown_max: shown.at(-1),
    server_p50: pct(of('server'), 50),
    server_p95: pct(of('server'), 95),
    slowest_p50: pct(of('slowest'), 50),
    requests: pct(of('requests'), 50),
    runs: samples.length,
  };
};
const waitShown = async () =>
  (await page.waitForFunction(() => window.__shown, null, { timeout: probe ? 15000 : 60000 })).jsonValue();

/** Until the page fetches nothing more, or a second: some keep a connection open for their notifications. */
const settle = () => page.waitForLoadState('networkidle', { timeout: 1000 }).catch(() => {});

/** A full load of the view's address. */
async function load(view) {
  await page.evaluate((want) => sessionStorage.setItem('__want', JSON.stringify(want)), view.want);
  await page.goto(forge.base + view.url, { waitUntil: 'commit' });
  const shown = await waitShown();
  // the page settles before the next one: what it still fetches is not charged to the next run
  await settle();
  return shown;
}

/**
 * A click inside an app that changes page without loading one: from another page of the project,
 * freshly loaded (nothing of the view is in memory), its router is sent to the view's address.
 */
async function click(view) {
  await page.evaluate(() => sessionStorage.removeItem('__want'));
  await page.goto(forge.base + forge.from(view), { waitUntil: 'load' });
  await settle();
  await page.evaluate(
    ({ want, url }) => {
      window.__watch(want, performance.now());
      history.pushState(null, '', url);
      dispatchEvent(new PopStateEvent('popstate', { state: null }));
    },
    { want: view.want, url: view.url },
  );
  const shown = await waitShown();
  await settle();
  return shown;
}

const results = {};
const modes = forge.from ? { load, click } : { load };
for (const view of views) {
  results[view.name] = {};
  for (const [mode, run] of Object.entries(modes)) {
    const samples = [];
    try {
      for (let i = 0; i < (probe ? 1 : warmup + runs); i++) {
        const shown = await run(view);
        if (i >= warmup || probe) samples.push(shown);
      }
    } catch {
      console.log(`${view.name.padEnd(14)} ${mode.padEnd(5)} NOT SHOWN  ${page.url()}`);
      if (probe) await page.screenshot({ path: `probe/${name}-${view.name}-${mode}.png` });
      continue;
    }
    if (probe) await page.screenshot({ path: `probe/${name}-${view.name}-${mode}.png` });
    const r = summary(samples);
    results[view.name][mode] = r;
    const ms = (n) => `${n.toFixed(0).padStart(5)} ms`;
    console.log(
      `${view.name.padEnd(14)} ${mode.padEnd(5)} shown p50 ${ms(r.shown_p50)} p95 ${ms(r.shown_p95)}   server p50 ${ms(r.server_p50)} in ${r.requests} requests (slowest ${ms(r.slowest_p50)})`,
    );
  }
}
await browser.close();
const out = flag('--out', null);
if (out) {
  // some views only: they join those the file has
  const before = only && existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')).views : {};
  writeFileSync(out, `${JSON.stringify({ forge: name, runs, views: { ...before, ...results } }, null, 2)}\n`);
}
