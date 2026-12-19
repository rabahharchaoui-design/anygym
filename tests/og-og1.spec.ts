// PLAN OG1: the link preview card as other people's phones and servers see it: the built index.html
// carries every og: and twitter: tag with a full https address under the app's live address, and the
// picture those tags name is served here as a plain static PNG, exactly 1200 x 630.
// What only the real apps can show (iMessage, WhatsApp and X drawing the card, and their caches) is
// not faked here; reports/og1/ holds mock-ups made by scripts/og/preview.mjs.
import { expect, test } from './fixtures';

const SITE = 'https://rabahharchaoui-design.github.io/anygym/';
const OG = ['og:type', 'og:url', 'og:site_name', 'og:title', 'og:description', 'og:image', 'og:image:type', 'og:image:width', 'og:image:height', 'og:image:alt'];
const TWITTER = ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt'];

test('the built page has every link preview tag, with addresses under the live app', async ({ page }) => {
  await page.goto('./');
  const content = (sel: string) => page.locator(sel).first().getAttribute('content');
  for (const key of OG) expect(await content(`meta[property="${key}"]`), key).toBeTruthy();
  for (const key of TWITTER) expect(await content(`meta[name="${key}"]`), key).toBeTruthy();
  for (const sel of ['meta[property="og:url"]', 'meta[property="og:image"]', 'meta[name="twitter:image"]']) {
    const url = (await content(sel))!;
    expect(url, sel).toMatch(/^https:\/\//);
    expect(url.startsWith(SITE), sel).toBe(true);
  }
  expect(await content('meta[property="og:url"]')).toBe(SITE);
  expect(await content('meta[name="twitter:card"]')).toBe('summary_large_image');
  expect(await content('meta[name="twitter:image"]')).toBe(await content('meta[property="og:image"]'));
});

test('the picture the tags name is served at /anygym/, a 1200 x 630 PNG', async ({ page }) => {
  await page.goto('./');
  const image = (await page.locator('meta[property="og:image"]').getAttribute('content'))!;
  // The live address maps onto this server's /anygym/: the same path, so the same file.
  const local = new URL(image.slice(SITE.length), page.url()).href;
  expect(new URL(local).pathname).toBe('/anygym/og-card.png');
  const res = await page.request.get(local);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('image/png');
  const buf = await res.body();
  expect(buf.subarray(1, 4).toString('ascii')).toBe('PNG');
  expect([buf.readUInt32BE(16), buf.readUInt32BE(20)]).toEqual([1200, 630]);
  expect(await page.locator('meta[property="og:image:width"]').getAttribute('content')).toBe('1200');
  expect(await page.locator('meta[property="og:image:height"]').getAttribute('content')).toBe('630');
});
