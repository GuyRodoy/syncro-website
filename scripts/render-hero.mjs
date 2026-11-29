// Renders the hero building component (public/syncro-building-v3.js) with Playwright:
//   (a) public/hero-static.png  - frame 0 (complete building), used for reduced motion / LCP fallback
//   (b) public/og.png           - 1200x630 OG image
//   (c) hero-loop.mp4           - the full loop at 1080p (only if ffmpeg is on PATH), for social / decks. Not used on the site.
// Requires: npx playwright install chromium
import { chromium } from 'playwright';
// Uses the installed Google Chrome when Playwright's own Chromium is not downloaded.
const launch = async () => { try { return await chromium.launch(); } catch { return chromium.launch({ channel: 'chrome' }); } };
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';

const FPS = 30, LOOP_S = 27;
const wantVideo = process.argv.includes('--video');
const page = async (browser, w, h) => {
  const p = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
  await p.setContent(`<!doctype html><html><body style="margin:0;background:#071723"><syncro-building-v3 static style="width:${w}px;height:${h}px"></syncro-building-v3></body></html>`);
  await p.addScriptTag({ path: resolve('public/syncro-building-v3.js') });
  await p.waitForTimeout(300);
  return p;
};

const browser = await launch();
{
  const p = await page(browser, 1440, 900);
  writeFileSync('public/hero-static.png', Buffer.from((await p.evaluate(() => document.querySelector('syncro-building-v3').frame0())).split(',')[1], 'base64'));
  console.log('wrote public/hero-static.png');
}
{
  const p = await page(browser, 1200, 630);
  writeFileSync('public/og.png', Buffer.from((await p.evaluate(() => document.querySelector('syncro-building-v3').frame0())).split(',')[1], 'base64'));
  console.log('wrote public/og.png');
}
if (wantVideo) {
  const dir = 'hero-frames'; if (existsSync(dir)) rmSync(dir, { recursive: true }); mkdirSync(dir);
  const p = await page(browser, 1920, 1080);
  await p.evaluate(() => { const b = document.querySelector('syncro-building-v3'); b._static = false; });
  for (let i = 0; i < FPS * LOOP_S; i++) {
    const t = i / FPS;
    const data = await p.evaluate((t) => { const b = document.querySelector('syncro-building-v3'); b.draw(t); return b.canvas.toDataURL('image/png'); }, t);
    writeFileSync(`${dir}/${String(i).padStart(5, '0')}.png`, Buffer.from(data.split(',')[1], 'base64'));
  }
  try {
    execSync(`ffmpeg -y -framerate ${FPS} -i ${dir}/%05d.png -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart hero-loop.mp4`, { stdio: 'inherit' });
    console.log('wrote hero-loop.mp4');
  } catch { console.log('ffmpeg not available; frames left in ./hero-frames'); }
}
await browser.close();
