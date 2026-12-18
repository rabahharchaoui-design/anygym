// PLAN 7.3: install checks (SPEC 1, 13.3): what an iPhone and an Android phone read to put AnyGym on
// the Home Screen, and the startup budget with the map kept out of the first download. What only a
// real phone can show (the Add to Home Screen sheet, the splash, the status bar over the notch, the
// maskable crop in the launcher) is listed in the 7.3 report, not faked here.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from './fixtures';
// @ts-expect-error plain .mjs script, no types
import { initialScripts, measure } from '../scripts/perf-budget.mjs';

const token = (name: string): string => {
  const css = readFileSync(resolve('src/styles/tokens.css'), 'utf8');
  return new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})`).exec(css)![1]!.toLowerCase();
};

type Icon = { src: string; sizes: string; type: string; purpose?: string };

test('@matrix the manifest: scoped to /anygym/, standalone, portrait, token colours, icons that load at their sizes', async ({ page }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toMatch(/^\/anygym\//);
  const res = await page.request.get(new URL(href!, page.url()).href);
  expect(res.status()).toBe(200);
  const m = (await res.json()) as Record<string, unknown> & { icons: Icon[] };
  expect(m).toMatchObject({ name: 'AnyGym', short_name: 'AnyGym', start_url: '/anygym/', scope: '/anygym/', display: 'standalone', orientation: 'portrait' });
  // PLAN M8: the splash and the installed bar are the icon's pure black (--black); the page is --bg.
  expect(String(m.theme_color).toLowerCase()).toBe(token('black'));
  expect(String(m.background_color).toLowerCase()).toBe(token('black'));
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', new RegExp(`^${token('bg')}$`, 'i'));

  const want = [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']];
  for (const [sizes, purpose] of want) expect(m.icons.some((i) => i.sizes === sizes && (i.purpose ?? 'any') === purpose)).toBe(true);
  for (const icon of m.icons) {
    const url = new URL(icon.src, new URL(href!, page.url())).href;
    expect(new URL(url).pathname.startsWith('/anygym/')).toBe(true);
    const got = await page.request.get(url);
    expect(got.status(), url).toBe(200);
    expect(got.headers()['content-type']).toContain('image/png');
    const [w, h] = icon.sizes.split('x').map(Number);
    const size = await page.evaluate(async (u) => {
      const bmp = await createImageBitmap(await (await fetch(u)).blob());
      return [bmp.width, bmp.height];
    }, url);
    expect(size, url).toEqual([w, h]);
  }
});

test('@matrix index.html: Home Screen tags for iPhone and Android, and the worker under /anygym/', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
  await expect(page.locator('meta[name="mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
  await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute('content', 'black-translucent');
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'AnyGym');
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
  const touch = page.locator('link[rel="apple-touch-icon"]');
  await expect(touch).toHaveAttribute('sizes', '180x180');
  const touchUrl = new URL((await touch.getAttribute('href'))!, page.url()).href;
  expect(new URL(touchUrl).pathname.startsWith('/anygym/')).toBe(true);
  expect((await page.request.get(touchUrl)).status()).toBe(200);
  const size = await page.evaluate(async (u) => {
    const bmp = await createImageBitmap(await (await fetch(u)).blob());
    return [bmp.width, bmp.height];
  }, touchUrl);
  expect(size).toEqual([180, 180]);

  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(new URL(scope).pathname).toBe('/anygym/');
});

test('the first download: under 400 KB gzip, and the map library is not in it', () => {
  const dist = resolve(process.env.PW_DIST ?? 'dist');
  const files = (initialScripts(dist) as string[]).map((f) => f.slice(dist.length + 1));
  const { gzipBytes } = measure(dist) as { gzipBytes: number };
  expect(gzipBytes, files.join(', ')).toBeLessThan(400 * 1024);
  // The map is its own file (and its worker), so the check below is about something real.
  const assets = readdirSync(resolve(dist, 'assets'));
  expect(assets.some((f) => /^RunMapGl-.*\.js$/.test(f))).toBe(true);
  expect(assets.some((f) => /^maplibre-gl-worker-.*\.js$/.test(f))).toBe(true);
  for (const f of files) expect(f).not.toMatch(/maplibre|RunMapGl/i);
  // And no startup file carries MapLibre's own code (its class names stay in the map's file).
  for (const f of files) expect(readFileSync(resolve(dist, f), 'utf8')).not.toContain('maplibregl');
});
