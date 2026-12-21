#!/usr/bin/env node
// PLAN OG1, OG2: draws the link preview card (npm run og:card). Playwright Chromium opens
// scripts/og/card.html at exactly 1200 x 630, device scale 1, once per layout, and writes
// reports/og2/og-card-<n>.png; the chosen layout (variants.mjs CHOSEN) also goes to public/og-card.png.
// Each PNG is flattened to RGB on graphite (no alpha) and stored as a palette PNG (sharp).
// It prints the font that rendered and the measurements of each card (scripts/og/measure.mjs), and
// fails when a lockup is off centre, a band of the card holds only background, or a square-safe
// layout lets the icon or "AnyGym" leave the centre square.
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { measureCard, problems } from './measure.mjs';
import { CARD_FILE, CARD_HEIGHT, CARD_WIDTH, CHOSEN, LAYOUTS, WORDS } from './variants.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = pathToFileURL(join(ROOT, 'scripts/og/card.html')).href;
export const OUT_DIR = join(ROOT, 'reports/og2');
/** The centre square a square crop keeps: x 285 to 915 of 1200. */
const SQUARE = { left: (CARD_WIDTH - CARD_HEIGHT) / 2, right: (CARD_WIDTH + CARD_HEIGHT) / 2 };
const MAX_BYTES = 60 * 1024;

/** A screenshot as a small RGB palette PNG on graphite. */
export async function optimise(png) {
  return sharp(png).flatten({ background: '#111214' }).removeAlpha().png({ palette: true, colours: 128, compressionLevel: 9, effort: 10 }).toBuffer();
}

async function renderOne(page, n) {
  await page.goto(`${SOURCE}#${n}`);
  const font = await page.evaluate(async ({ n, words }) => {
    document.body.dataset.layout = n;
    document.querySelector('.name').textContent = words.name;
    document.querySelector('.slogan').textContent = words.slogan;
    document.querySelector('.sub').textContent = words.sub;
    await document.fonts.load('900 136px Inter');
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
    return document.fonts.check('900 136px Inter') ? 'Inter (src/assets/fonts/inter-latin-wght-normal.woff2)' : 'system fallback';
  }, { n, words: WORDS });
  const box = (sel) => page.locator(sel).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top };
  });
  const square = [];
  for (const sel of ['.icon', '.name']) {
    const b = await box(sel);
    if (b.left < SQUARE.left || b.right > SQUARE.right) square.push(`${sel} ${Math.round(b.left)} to ${Math.round(b.right)}`);
  }
  const bandTop = Math.round((await box('.bands')).top);
  const shot = await page.screenshot({ clip: { x: 0, y: 0, width: CARD_WIDTH, height: CARD_HEIGHT } });
  return { png: await optimise(shot), font, square, bandTop };
}

const fmt = (m) =>
  `margins L ${m.marginLeft} R ${m.marginRight} (diff ${m.marginDiff}), offset ${m.offset.toFixed(1)} px, ` +
  `longest empty band ${m.longestEmpty} px (${(m.emptyFraction * 100).toFixed(1)}%), ` +
  `vertical: top ${m.marginTop} bottom ${m.marginBottom} (group centre ${m.verticalOffset.toFixed(1)} px from the middle)`;

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  const failures = [];
  try {
    const page = await browser.newPage({ viewport: { width: CARD_WIDTH, height: CARD_HEIGHT }, deviceScaleFactor: 1 });
    for (const n of Object.keys(LAYOUTS)) {
      const { png, font, square, bandTop } = await renderOne(page, n);
      const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      if (info.width !== CARD_WIDTH || info.height !== CARD_HEIGHT || (await sharp(png).metadata()).hasAlpha) failures.push(`${n}: wrong size or alpha`);
      if (png.length > MAX_BYTES) failures.push(`${n}: ${png.length} bytes, over ${MAX_BYTES}`);
      const m = measureCard(data, { width: info.width, channels: info.channels, bandTop });
      for (const p of problems(m)) failures.push(`${n}: ${p}`);
      if (square.length && LAYOUTS[n].square) failures.push(`${n}: outside the centre square: ${square.join(', ')}`);
      console.log(`${n} ${LAYOUTS[n].label}: ${fmt(m)}; centre square: ${square.length ? `cuts ${square.join(', ')}` : 'icon and name inside'}; font: ${font}`);
      const outs = [join(OUT_DIR, `og-card-${n}.png`)];
      if (n === CHOSEN) outs.push(join(ROOT, 'public', CARD_FILE));
      for (const out of outs) {
        writeFileSync(out, png);
        console.log(`  ${out.slice(ROOT.length + 1)}  ${(statSync(out).size / 1024).toFixed(1)} KB`);
      }
    }
  } finally {
    await browser.close();
  }
  if (failures.length) {
    for (const f of failures) console.error(`FAIL ${f}`);
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
