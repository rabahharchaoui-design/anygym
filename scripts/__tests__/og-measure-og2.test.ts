// PLAN OG2: the card measurements render.mjs fails on (scripts/og/measure.mjs): centring, the margin
// difference and the dead space check, on small drawn cards and on the shipped picture.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script, no types
import { LIMITS, contentColumns, longestEmptyRun, measureCard, problems } from '../og/measure.mjs';

const BG = [0x11, 0x12, 0x14];
type Rect = { x: number; y: number; w: number; h: number; rgb: number[] };

/** A width x height RGB card on graphite with the given rectangles painted on it. */
function card(width: number, height: number, rects: Rect[]): Uint8Array {
  const raw = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) raw.set(BG, i * 3);
  for (const r of rects)
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) raw.set(r.rgb, (y * width + x) * 3);
  return raw;
}
const WHITE = [255, 255, 255];
const STEP = [0x1f, 0x21, 0x25]; // --surface-solid-2: reads as empty on a dark chat
const opts = (width: number, bandTop: number) => ({ width, channels: 3, bandTop });

describe('OG2 card measurements', () => {
  it('a centred lockup: equal margins, no offset, passes', () => {
    const m = measureCard(card(100, 50, [{ x: 10, y: 10, w: 80, h: 20, rgb: WHITE }]), opts(100, 40));
    expect(m).toMatchObject({ marginLeft: 10, marginRight: 10, marginDiff: 0, offset: 0, longestEmpty: 10 });
    expect(problems(m)).toEqual([]);
  });

  it('a lockup pushed right: offset and margin difference fail with their numbers', () => {
    const m = measureCard(card(100, 50, [{ x: 14, y: 10, w: 80, h: 20, rgb: WHITE }]), opts(100, 40));
    expect(m.offset).toBe(4);
    expect(m.marginDiff).toBe(8);
    expect(problems(m)).toEqual([]); // exactly at both limits
    const off = measureCard(card(100, 50, [{ x: 15, y: 10, w: 80, h: 20, rgb: WHITE }]), opts(100, 40));
    expect(off.offset).toBe(5);
    expect(problems(off).join(' ')).toMatch(/5\.0 px off centre.*differ by 10 px/);
  });

  it('dead space: a band over 15% of the width with only background fails, even between pieces', () => {
    // two pieces with a 20 px gap in the middle of a 100 px card
    const m = measureCard(card(100, 50, [{ x: 5, y: 5, w: 35, h: 10, rgb: WHITE }, { x: 60, y: 5, w: 35, h: 10, rgb: WHITE }]), opts(100, 40));
    expect(m.longestEmpty).toBe(20);
    expect(problems(m).join(' ')).toMatch(/20 px band holds only background \(20\.0%/);
    expect(LIMITS.emptyFraction).toBe(0.15);
  });

  it('a dark graphite step counts as background (the strip that sank card C), and full-width bands below bandTop are ignored', () => {
    const raw = card(100, 50, [
      { x: 0, y: 0, w: 25, h: 40, rgb: STEP },
      { x: 30, y: 10, w: 60, h: 20, rgb: WHITE },
      { x: 0, y: 40, w: 100, h: 10, rgb: WHITE }, // the bottom bands
    ]);
    const m = measureCard(raw, opts(100, 40));
    expect(m.marginLeft).toBe(30);
    expect(m.longestEmpty).toBe(30);
    expect(problems(m).length).toBe(3);
    expect(longestEmptyRun(contentColumns(raw, opts(100, 40)))).toBe(30);
    // counting the bands, every column would hold something
    expect(longestEmptyRun(contentColumns(raw, opts(100, 50)))).toBe(0);
  });

  it('reports where the group sits vertically above the bands', () => {
    const m = measureCard(card(100, 50, [{ x: 10, y: 6, w: 80, h: 20, rgb: WHITE }]), opts(100, 40));
    expect([m.marginTop, m.marginBottom, m.verticalOffset]).toEqual([6, 14, -4]);
  });

  it('the shipped card passes: centred, no dead band', async () => {
    const png = readFileSync(resolve('public/og-card.png'));
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const bandTop = info.height - 62; // card.html --bands
    const m = measureCard(data, { width: info.width, channels: info.channels, bandTop });
    expect(problems(m)).toEqual([]);
    expect(Math.abs(m.offset)).toBeLessThanOrEqual(4);
  });
});
