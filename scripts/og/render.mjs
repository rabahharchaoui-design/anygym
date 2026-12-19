#!/usr/bin/env node
// PLAN OG1: draws the link preview card (npm run og:card). Playwright Chromium opens scripts/og/card.html
// at exactly 1200 x 630, device scale 1, once per variant, and writes reports/og1/og-card-<v>.png; the
// chosen variant (variants.mjs CHOSEN) also goes to public/og-card.png. Each PNG is flattened to RGB
// on graphite (no alpha) and stored as a palette PNG (sharp), so it stays small for the phones that fetch it.
// It prints the font that actually rendered and fails when the icon or "AnyGym" leaves the centre square.
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { CARD_FILE, CARD_HEIGHT, CARD_WIDTH, CHOSEN, VARIANTS } from './variants.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = pathToFileURL(join(ROOT, 'scripts/og/card.html')).href;
export const OUT_DIR = join(ROOT, 'reports/og1');
/** The centre square a square crop keeps: x 285 to 915 of 1200. */
const SQUARE = { left: (CARD_WIDTH - CARD_HEIGHT) / 2, right: (CARD_WIDTH + CARD_HEIGHT) / 2 };

/** A screenshot as a small RGB palette PNG on graphite. */
export async function optimise(png) {
  return sharp(png).flatten({ background: '#111214' }).removeAlpha().png({ palette: true, colours: 128, compressionLevel: 9, effort: 10 }).toBuffer();
}

async function renderOne(page, v) {
  await page.goto(`${SOURCE}#${v}`);
  const font = await page.evaluate(async ({ v, words }) => {
    document.body.dataset.v = v;
    document.querySelector('.slogan').textContent = words.slogan;
    document.querySelector('.sub').textContent = words.sub;
    await document.fonts.load('900 142px Inter');
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
    return document.fonts.check('900 142px Inter') ? 'Inter (src/assets/fonts/inter-latin-wght-normal.woff2)' : 'system fallback';
  }, { v, words: VARIANTS[v] });
  const box = async (sel) => page.locator(sel).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, bottom: r.bottom };
  });
  for (const sel of ['.icon', '.name']) {
    const b = await box(sel);
    if (b.left < SQUARE.left || b.right > SQUARE.right) throw new Error(`${v}: ${sel} leaves the centre square (${Math.round(b.left)} to ${Math.round(b.right)})`);
  }
  const sub = await box('.sub');
  if (sub.right > CARD_WIDTH - 32 || sub.bottom > CARD_HEIGHT - 24) throw new Error(`${v}: the sub-line runs off the card`);
  const slogan = await box('.slogan');
  if (slogan.right > CARD_WIDTH - 32) throw new Error(`${v}: the slogan runs off the card`);
  const shot = await page.screenshot({ clip: { x: 0, y: 0, width: CARD_WIDTH, height: CARD_HEIGHT } });
  return { png: await optimise(shot), font };
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: CARD_WIDTH, height: CARD_HEIGHT }, deviceScaleFactor: 1 });
    for (const v of Object.keys(VARIANTS)) {
      const { png, font } = await renderOne(page, v);
      const meta = await sharp(png).metadata();
      if (meta.width !== CARD_WIDTH || meta.height !== CARD_HEIGHT || meta.hasAlpha) throw new Error(`${v}: ${meta.width} x ${meta.height}, alpha ${meta.hasAlpha}`);
      const outs = [join(OUT_DIR, `og-card-${v}.png`)];
      if (v === CHOSEN) outs.push(join(ROOT, 'public', CARD_FILE));
      for (const out of outs) {
        writeFileSync(out, png);
        console.log(`${out.slice(ROOT.length + 1)}  ${Math.round(statSync(out).size / 1024)} KB  font: ${font}`);
      }
    }
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
