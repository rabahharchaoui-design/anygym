#!/usr/bin/env node
// PLAN OG1: "how it will look" mock-ups of the link preview card for the owner (npm run og:preview,
// after npm run og:card). Drawn here with Playwright Chromium from the rendered PNGs; they are
// mock-ups made here, NOT screenshots from iMessage, WhatsApp or X, and each one says so on it.
// Writes into reports/og1/: imessage-light.png, imessage-dark.png, whatsapp-thumb.png, x-card.png
// (the chosen card) and choose.png (the three variants side by side at iMessage size).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { OUT_DIR } from './render.mjs';
import { CHOSEN, SITE, VARIANTS } from './variants.mjs';

const DOMAIN = new URL(SITE).hostname;
const NOTE = 'Mock-up made here, not a screenshot from the real app.';
const dataUrl = (v) => `data:image/png;base64,${readFileSync(join(OUT_DIR, `og-card-${v}.png`)).toString('base64')}`;

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; }
  body { font-family: -apple-system, system-ui, 'Helvetica Neue', sans-serif; padding: 20px; display: inline-block; }
  .note { font-size: 12px; margin-bottom: 14px; opacity: 0.75; }
  .row { display: flex; gap: 20px; align-items: flex-start; }
  .label { font-size: 13px; font-weight: 600; margin-bottom: 8px; }`;

/** iMessage's rich link: the full 1.91:1 picture, then the title and the domain, in a rounded card. */
function imessage(v, dark) {
  const card = dark ? '#262628' : '#e9e9eb';
  const ink = dark ? '#fff' : '#000';
  return `
    <div style="width:300px;border-radius:18px;overflow:hidden;background:${card};margin-left:auto">
      <img src="${dataUrl(v)}" style="display:block;width:300px;height:157px" />
      <div style="padding:8px 12px 10px;color:${ink}">
        <div style="font-size:15px;font-weight:600;line-height:1.25">AnyGym</div>
        <div style="font-size:13px;opacity:0.55;line-height:1.3">${DOMAIN}</div>
      </div>
    </div>`;
}

function chatPage(v, dark) {
  const bg = dark ? '#000' : '#fff';
  const ink = dark ? '#fff' : '#000';
  return `<style>${BASE_CSS} body{background:${bg};color:${ink};width:390px}</style>
    <div class="note">iMessage, ${dark ? 'dark' : 'light'}. ${NOTE}</div>
    <div style="font-size:13px;opacity:0.5;text-align:center;margin-bottom:10px">Today 9:41</div>
    ${imessage(v, dark)}`;
}

/** WhatsApp's small link preview: a square thumbnail cut from the centre, the title and the words beside it. */
function whatsappPage(v) {
  const w = VARIANTS[v];
  return `<style>${BASE_CSS} body{background:#0b141a;color:#e9edef;width:390px}</style>
    <div class="note">WhatsApp-style small preview (centre square crop). ${NOTE}</div>
    <div style="width:320px;margin-left:auto;background:#005c4b;border-radius:10px;padding:4px">
      <div style="display:flex;background:#025144;border-radius:8px;overflow:hidden">
        <div style="width:88px;height:88px;flex:none;background:url('${dataUrl(v)}') center/auto 88px no-repeat"></div>
        <div style="padding:8px 10px;min-width:0">
          <div style="font-size:14px;font-weight:600">AnyGym</div>
          <div style="font-size:12.5px;opacity:0.75;line-height:1.3">${w.slogan} ${w.sub}</div>
          <div style="font-size:12px;opacity:0.55;margin-top:2px">${DOMAIN}</div>
        </div>
      </div>
      <div style="padding:6px 6px 4px;font-size:14px">${SITE}</div>
    </div>`;
}

/** X's large card: the picture at 1.91:1 with rounded corners and the domain over its foot. */
function xPage(v) {
  return `<style>${BASE_CSS} body{background:#000;color:#e7e9ea;width:556px}</style>
    <div class="note">X-style large card (summary_large_image). ${NOTE}</div>
    <div style="position:relative;width:516px;border-radius:16px;overflow:hidden;border:1px solid #2f3336">
      <img src="${dataUrl(v)}" style="display:block;width:516px;height:270px" />
      <div style="position:absolute;left:12px;bottom:12px;background:rgba(0,0,0,0.77);color:#fff;font-size:13px;padding:2px 6px;border-radius:4px">AnyGym</div>
    </div>
    <div style="font-size:13px;color:#71767b;margin-top:4px">From ${DOMAIN}</div>`;
}

function choosePage() {
  const cells = Object.keys(VARIANTS).map((v) => `
    <div>
      <div class="label">${v.toUpperCase()}${v === CHOSEN ? ' (recommended)' : ''}: ${VARIANTS[v].slogan}</div>
      ${imessage(v, false)}
    </div>`).join('');
  return `<style>${BASE_CSS} body{background:#fff;color:#000}</style>
    <div class="note">The three cards at iMessage size (about 300 pt wide), light chat. ${NOTE}</div>
    <div class="row">${cells}</div>`;
}

const SHOTS = [
  ['imessage-light.png', chatPage(CHOSEN, false)],
  ['imessage-dark.png', chatPage(CHOSEN, true)],
  ['whatsapp-thumb.png', whatsappPage(CHOSEN)],
  ['x-card.png', xPage(CHOSEN)],
  ['choose.png', choosePage()],
];

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 });
  for (const [file, html] of SHOTS) {
    await page.setContent(`<!doctype html><html><body>${html}</body></html>`);
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    await page.locator('body').screenshot({ path: join(OUT_DIR, file) });
    console.log(`reports/og1/${file}`);
  }
} finally {
  await browser.close();
}
