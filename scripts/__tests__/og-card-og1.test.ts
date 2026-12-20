// PLAN OG1: index.html's link preview tags and the picture on disk agree, so the card cannot be
// renamed, resized or reworded without the tags (and the other way round).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script, no types
import { CARD_FILE, CARD_HEIGHT, CARD_WIDTH, CHOSEN, LAYOUTS, SITE, WORDS, description } from '../og/variants.mjs';

const html = readFileSync(resolve('index.html'), 'utf8');
const tag = (attr: 'property' | 'name', key: string): string | undefined =>
  new RegExp(`<meta ${attr}="${key.replace(/[.:]/g, '\\$&')}" content="([^"]*)"`).exec(html)?.[1];

/** Width, height and colour type from a PNG's IHDR chunk. */
function pngHeader(buf: Buffer) {
  expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(buf.subarray(12, 16).toString('ascii')).toBe('IHDR');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), colourType: buf[25] };
}

describe('OG1 link preview', () => {
  const imageUrl = `${SITE}${CARD_FILE}`;

  it('has every og: and twitter: tag, with full https addresses under the app', () => {
    expect(tag('property', 'og:type')).toBe('website');
    expect(tag('property', 'og:url')).toBe(SITE);
    expect(tag('property', 'og:site_name')).toBe('AnyGym');
    expect(tag('property', 'og:title')).toBe('AnyGym');
    expect(tag('property', 'og:image')).toBe(imageUrl);
    expect(tag('property', 'og:image:type')).toBe('image/png');
    expect(tag('property', 'og:image:width')).toBe(String(CARD_WIDTH));
    expect(tag('property', 'og:image:height')).toBe(String(CARD_HEIGHT));
    expect(tag('name', 'twitter:card')).toBe('summary_large_image');
    expect(tag('name', 'twitter:title')).toBe('AnyGym');
    expect(tag('name', 'twitter:image')).toBe(imageUrl);
    expect(tag('property', 'og:image:alt')).toMatch(/^AnyGym: /);
    expect(tag('name', 'twitter:image:alt')).toBe(tag('property', 'og:image:alt'));
    expect(SITE).toMatch(/^https:\/\/[^/]+\/anygym\/$/);
  });

  it('says the approved card words, and the page description stays the app’s own', () => {
    expect(tag('property', 'og:description')).toBe(description());
    expect(tag('name', 'twitter:description')).toBe(description());
    expect(tag('property', 'og:image:alt')).toBe(`AnyGym: ${description()}`);
    // index.html's own description is the app's sentence, not the card's: it stays as it is.
    expect(tag('name', 'description')).toBe('Your training keeps working in any gym.');
    expect(Object.keys(LAYOUTS)).toContain(CHOSEN);
    // The owner's approved words (OG1, Dec 19).
    expect(description()).toBe('Train anywhere. Full gym, hotel gym or no gear at all.');
    expect(WORDS.name).toBe('AnyGym');
  });

  it('names a picture that is in public/, 1200 x 630, without alpha, small enough to fetch fast', () => {
    const buf = readFileSync(resolve('public', CARD_FILE));
    const { width, height, colourType } = pngHeader(buf);
    expect([width, height]).toEqual([CARD_WIDTH, CARD_HEIGHT]);
    expect([2, 3]).toContain(colourType); // RGB or palette: no alpha channel
    expect(buf.length).toBeLessThan(60 * 1024);
  });

  it('keeps the card out of the service worker precache', () => {
    const config = readFileSync(resolve('vite.config.ts'), 'utf8');
    expect(/globIgnores:\s*\[[^\]]*'og-card\.png'/.exec(config)).not.toBeNull();
  });
});
