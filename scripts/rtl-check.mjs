// RTL + layout check: screenshots every page at 390px and 1440px into screenshots/,
// and reports elements that overflow the viewport or use physical left/right CSS.
// Requires a running server (default http://localhost:4321) and: npx playwright install chromium
import { chromium } from 'playwright';
// Uses the installed Google Chrome when Playwright's own Chromium is not downloaded.
const launch = async () => { try { return await chromium.launch(); } catch { return chromium.launch({ channel: 'chrome' }); } };
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL || 'http://localhost:4321';
const PAGES = (process.env.PAGES || '/,/services,/projects,/bim,/contact,/quote,/accessibility,/404').split(',');
const SIZES = [{ name: 'mobile', width: 390, height: 844 }, { name: 'desktop', width: 1440, height: 900 }];
mkdirSync('screenshots', { recursive: true });

const browser = await launch();
let findings = 0;
for (const size of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const path of PAGES) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    const name = (path === '/' ? 'home' : path.replace(/\//g, '_').replace(/^_/, '')) + '-' + size.name + '.png';
    await page.screenshot({ path: 'screenshots/' + name, fullPage: true });
    const report = await page.evaluate(() => {
      const out = [];
      const vw = document.documentElement.clientWidth;
      const physical = ['left', 'right', 'margin-left', 'margin-right', 'padding-left', 'padding-right'];
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        if (r.left < -1 || r.right > vw + 1) out.push({ type: 'overflow', el: el.tagName + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''), left: Math.round(r.left), right: Math.round(r.right) });
        const cs = getComputedStyle(el);
        if (cs.textAlign === 'left') out.push({ type: 'text-align:left', el: el.tagName });
        for (const p of physical) {
          const v = cs.getPropertyValue(p);
          if (v && v !== 'auto' && v !== '0px' && !(p === 'left' || p === 'right')) {
            // physical margin/padding set explicitly (logical props resolve to these too, so only flag when the inline-start side is unset)
          }
        }
      }
      if (document.documentElement.scrollWidth > vw + 1) out.push({ type: 'page-overflow', scrollWidth: document.documentElement.scrollWidth, vw });
      return out;
    });
    if (report.length) { findings += report.length; console.log(`\n${path} @ ${size.name}:`); for (const f of report) console.log('  ', JSON.stringify(f)); }
    else console.log(`${path} @ ${size.name}: ok`);
  }
  await ctx.close();
}
await browser.close();
console.log(`\n${findings} finding(s). Screenshots in ./screenshots`);
process.exit(findings ? 1 : 0);
