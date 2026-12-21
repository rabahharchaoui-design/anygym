#!/usr/bin/env node
// PLAN OG1, OG2: "how it will look" mock-ups of the link preview card for the owner (npm run og:preview,
// after npm run og:card). Drawn here with Playwright Chromium from the rendered PNGs; they are
// mock-ups made here, NOT screenshots from iMessage, WhatsApp or X, and each one says so on it.
// Writes into reports/og2/, for each layout n: imessage-dark-n.png, imessage-light-n.png,
// whatsapp-n.png (centre square crop), x-n.png; and choose.png: the three layouts and the card live
// now (reports/og1/og-card-c.png, the OG1 pick) at iMessage size on a dark chat.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { OUT_DIR } from './render.mjs';
import { CHOSEN, LAYOUTS, SITE, WORDS } from './variants.mjs';

const DOMAIN = new URL(SITE).hostname;
const NOTE = 'Mock-up made here, not a screenshot from the real app.';
const LIVE = join(OUT_DIR, '../og1/og-card-c.png');
const src = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`;
const cardFile = (n) => join(OUT_DIR, `og-card-${n}.png`);

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; }
  body { font-family: -apple-system, system-ui, 'Helvetica Neue', sans-serif; padding: 20px; display: inline-block; }
  .note { font-size: 12px; margin-bottom: 14px; opacity: 0.75; }
  .row { display: flex; gap: 22px; align-items: flex-start; }
  .label { font-size: 14px; font-weight: 600; margin-bottom: 8px; }`;

/** iMessage's rich link: the full 1.91:1 picture above a caption bar with the title and the domain. */
function imessage(file, dark) {
  const bar = dark ? '#2c2c2e' : '#e9e9eb';
  const ink = dark ? '#fff' : '#000';
  return `
    <div style="width:300px;border-radius:18px;overflow:hidden;background:${bar}">
      <img src="${src(file)}" style="display:block;width:300px;height:157px" />
      <div style="padding:8px 12px 10px;color:${ink}">
        <div style="font-size:15px;font-weight:600;line-height:1.25">AnyGym</div>
        <div style="font-size:13px;opacity:0.55;line-height:1.3">${DOMAIN}</div>
      </div>
    </div>`;
}

function chatPage(n, dark) {
  const bg = dark ? '#000' : '#fff';
  const ink = dark ? '#fff' : '#000';
  return `<style>${BASE_CSS} body{background:${bg};color:${ink};width:390px}</style>
    <div class="note">Layout ${n}, iMessage ${dark ? 'dark' : 'light'}. ${NOTE}</div>
    <div style="font-size:13px;opacity:0.5;text-align:center;margin-bottom:10px">Today 9:41</div>
    <div style="display:flex;justify-content:flex-end">${imessage(cardFile(n), dark)}</div>`;
}

/** WhatsApp's small link preview: a square thumbnail cut from the centre, the title and words beside it. */
function whatsappPage(n) {
  return `<style>${BASE_CSS} body{background:#0b141a;color:#e9edef;width:390px}</style>
    <div class="note">Layout ${n}, WhatsApp-style small preview (centre square crop). ${NOTE}</div>
    <div style="width:320px;margin-left:auto;background:#005c4b;border-radius:10px;padding:4px">
      <div style="display:flex;background:#025144;border-radius:8px;overflow:hidden">
        <div style="width:88px;height:88px;flex:none;background:url('${src(cardFile(n))}') center/auto 88px no-repeat"></div>
        <div style="padding:8px 10px;min-width:0">
          <div style="font-size:14px;font-weight:600">AnyGym</div>
          <div style="font-size:12.5px;opacity:0.75;line-height:1.3">${WORDS.slogan} ${WORDS.sub}</div>
          <div style="font-size:12px;opacity:0.55;margin-top:2px">${DOMAIN}</div>
        </div>
      </div>
      <div style="padding:6px 6px 4px;font-size:14px">${SITE}</div>
    </div>`;
}

/** X's large card: the picture at 1.91:1 with rounded corners and the title over its foot. */
function xPage(n) {
  return `<style>${BASE_CSS} body{background:#000;color:#e7e9ea;width:556px}</style>
    <div class="note">Layout ${n}, X-style large card (summary_large_image). ${NOTE}</div>
    <div style="position:relative;width:516px;border-radius:16px;overflow:hidden;border:1px solid #2f3336">
      <img src="${src(cardFile(n))}" style="display:block;width:516px;height:270px" />
      <div style="position:absolute;left:12px;bottom:12px;background:rgba(0,0,0,0.77);color:#fff;font-size:13px;padding:2px 6px;border-radius:4px">AnyGym</div>
    </div>
    <div style="font-size:13px;color:#71767b;margin-top:4px">From ${DOMAIN}</div>`;
}

function choosePage() {
  const cells = Object.keys(LAYOUTS).map((n) => `
    <div>
      <div class="label">${n}. ${LAYOUTS[n].label}${n === CHOSEN ? ' (recommended)' : ''}</div>
      ${imessage(cardFile(n), true)}
    </div>`);
  cells.push(`<div style="opacity:0.85"><div class="label">Live now</div>${imessage(LIVE, true)}</div>`);
  return `<style>${BASE_CSS} body{background:#000;color:#fff}</style>
    <div class="note">The three layouts and the card live now, at iMessage size (about 300 pt wide), dark chat. ${NOTE}</div>
    <div class="row">${cells.join('')}</div>`;
}

const SHOTS = [['choose.png', choosePage()]];
for (const n of Object.keys(LAYOUTS)) {
  SHOTS.push([`imessage-dark-${n}.png`, chatPage(n, true)], [`imessage-light-${n}.png`, chatPage(n, false)]);
  SHOTS.push([`whatsapp-${n}.png`, whatsappPage(n)], [`x-${n}.png`, xPage(n)]);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 2 });
  for (const [file, html] of SHOTS) {
    await page.setContent(`<!doctype html><html><body>${html}</body></html>`);
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    await page.locator('body').screenshot({ path: join(OUT_DIR, file) });
    console.log(`reports/og2/${file}`);
  }
} finally {
  await browser.close();
}
