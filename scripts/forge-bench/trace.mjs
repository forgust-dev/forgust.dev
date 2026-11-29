// Lists what a page fetches and when, to see where its time goes: node trace.mjs <forge> <view>
import { chromium } from 'playwright';
import { forges } from './views.mjs';

const forge = forges[process.argv[2]];
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await forge.login(page);

const view = forge.views.find((v) => v.name === process.argv[3]);
await page.goto(forge.base + view.url, { waitUntil: 'networkidle' });
await page.goto(forge.base + view.url, { waitUntil: 'networkidle' });
const entries = await page.evaluate(() =>
  [performance.getEntriesByType('navigation')[0], ...performance.getEntriesByType('resource')].map((e) => ({
    url: e.name.replace(location.origin, '').slice(0, 90),
    start: Math.round(e.startTime),
    end: Math.round(e.responseEnd),
    size: e.transferSize,
  })),
);
for (const e of entries)
  console.log(String(e.start).padStart(6), String(e.end).padStart(6), String(e.size).padStart(8), e.url);
console.log(
  await page.evaluate(() =>
    performance
      .getEntriesByType('paint')
      .map((p) => `${p.name} ${Math.round(p.startTime)}`)
      .join(', '),
  ),
);
await browser.close();
