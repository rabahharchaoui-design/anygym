// The "Show me 6" tiles offline: a photo the cache named that then does not load (its file is gone) says
// "No photo", as the deck card's own demo does, never a broken picture.
import { allowConsoleErrors, expect, test } from './fixtures';
import { onMobileData, swInCharge } from './helpers/offline';
import { pastIntake, pickTarget } from './helpers/quick';

test.use({ serviceWorkers: 'allow' });
test.skip(() => !['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'iPhone 15 and iPhone SE');

test('Show me 6 offline: a kept photo that does not load says "No photo", never a broken picture', async ({ page, context }) => {
  test.setTimeout(90_000);
  await onMobileData(page); // the gym's demos are not saved ahead
  // The worker first: pastIntake reloads, and a reload during the worker's install can leave WebKit waiting for it for good.
  await page.goto('./');
  await swInCharge(page);
  await pastIntake(page);
  await swInCharge(page);
  await page.getByTestId('build-card').tap();
  await page.getByTestId('min-45').tap();
  await pickTarget(page, 'chest');
  const name = page.getByTestId('deck-name');
  const offer = page.getByTestId('show-six');
  const swap = page.getByTestId('deck-swap');
  // Lefts until a slot with room offers its six; a slot that runs out is kept.
  for (let lefts = 0, i = 0; i < 40 && !(await offer.isVisible()); i++) {
    const before = (await name.textContent())!;
    const out = (await page.getByTestId('swap-label').textContent()) === 'No other option here' || lefts > 3;
    lefts = out ? 0 : lefts + 1;
    await (out ? page.getByTestId('deck-keep') : swap).tap();
    await expect.poll(async () => (await name.textContent()) !== before || (await page.getByTestId('swap-label').textContent()) === 'No other option here').toBe(true);
    await expect.poll(() => page.getByTestId('deck-card').evaluate((el) => el.getAnimations().length)).toBe(0);
  }
  await expect(offer).toBeVisible();

  // The files that are not there, provoked here on purpose: the service worker says so twice for each.
  allowConsoleErrors(/^pageerror: no-response: no-response :: \[\{"url":"[^"]+\/exc?\/[^"]+\.webp/, /^pageerror: \/localhost:\d+\/anygym\/exc?\/\S+\.webp(\?v=\w+)?\.$/);
  await context.setOffline(true);
  try {
    // The cache names every WebP photo; none of the files is there when it is drawn.
    await page.evaluate(() => {
      const w = window as unknown as { __failed: number };
      w.__failed = 0;
      document.addEventListener('error', (e) => e.target instanceof HTMLImageElement && w.__failed++, true);
      const real = caches.match.bind(caches);
      caches.match = async (r, o) => (/\/exc?\/.+\.webp/.test(String(r)) ? new Response('p', { headers: { 'Content-Type': 'image/webp' } }) : real(r, o));
    });
    await offer.tap();
    const tiles = page.getByTestId('six-option');
    await expect(tiles.first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __failed: number }).__failed)).toBeGreaterThan(0);
    const broken = () => tiles.locator('img').evaluateAll((all) => (all as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth === 0).length);
    await expect.poll(broken).toBe(0);
    await expect(tiles.getByText('No photo').first()).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
