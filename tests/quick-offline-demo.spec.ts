// Open bug (Dec 1 list, "first offline demo"; SPEC 0, 4.3, 13.3): the Quick deck opened offline with a
// demo photo that was never kept shows the honest placeholder, never a broken picture or a console
// error; back online the same card's demo loads. A photo kept before going offline shows from the cache.
import { expect, test, type Page } from './fixtures';
import { offlineReady, onMobileData } from './helpers/offline';
import { card, pastIntake, pickTarget, waitForTargets } from './helpers/quick';
import { watchErrors } from './workout-helpers';

const ON = ['iPhone 15', 'iPhone SE'];

/** Every picture on the top card has loaded (none broken), and how many there are. */
const pictures = (page: Page) =>
  card(page).locator('img').evaluateAll((imgs) => imgs.map((i) => ({ done: (i as HTMLImageElement).complete, w: (i as HTMLImageElement).naturalWidth })));

test('Quick deck offline: a photo never kept shows the placeholder, no broken picture, and loads back online', async ({ page, context }) => {
  test.skip(!ON.includes(test.info().project.name), 'iPhone 15 and iPhone SE');
  const errors = watchErrors(page);
  await onMobileData(page); // the gym's demos are not saved ahead: the deck's photo was never kept
  await pastIntake(page);
  await offlineReady(page);
  // Nothing kept: the photo cache is empty, as on a phone that never showed these moves.
  await page.evaluate(async () => {
    await caches.delete('exercise-photos');
  });
  await context.setOffline(true);
  try {
    await page.goto('./#/quick?min=45');
    await waitForTargets(page);
    await pickTarget(page, 'chest');
    // The honest placeholder in the photo's frame; no picture element that could break.
    await expect(card(page).getByTestId('deck-demo')).toHaveCount(0);
    await expect(card(page)).toContainText('Photo when you are back online');
    expect((await pictures(page)).filter((p) => p.done && p.w === 0)).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
  // Back online: the same card shows its demo, every picture loaded.
  await expect(card(page).getByTestId('deck-demo')).toBeVisible();
  await expect.poll(async () => {
    const all = await pictures(page);
    return all.length > 0 && all.every((p) => p.done && p.w > 0);
  }).toBe(true);
  expect(errors).toEqual([]);
});
