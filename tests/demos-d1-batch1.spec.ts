// PLAN D1 batch 1 (owner approved Dec 25): Cable Chest Press, Machine Bicep Curl and Russian Twist
// show their replacement pictures again, in the workout's How to section and in exercise info, both
// frames loaded, never the equipment drawing in their place; Settings, About credits each source.
import { mkdirSync } from 'node:fs';
import { test, expect, type Locator, type Page } from './fixtures';
import { dbAll, dbPut, exerciseView, watchErrors } from './workout-helpers';
import { largestText } from './helpers/largeText';

const SESSION = 'd1-batch1';
const MOVES = [
  { id: 'Cable_Chest_Press', name: 'Cable Chest Press', author: 'Avid Fitness', title: 'Seated Cable Chest Press', source: 'https://www.youtube.com/watch?v=ejeOnsAIXw4', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/', changes: 'Resized and cropped.' },
  { id: 'Machine_Bicep_Curl', name: 'Machine Bicep Curl', author: 'Colossus Fitness', title: 'How to PROPERLY Bicep Curl Machine Press (LEARN FAST)', source: 'https://www.youtube.com/watch?v=QElooWsIgSs', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/', changes: 'Resized and cropped.' },
  { id: 'Russian_Twist', name: 'Russian Twist', author: 'Kampus Production', title: 'An Elderly Man Doing Ab Workout', source: 'https://www.pexels.com/video/an-elderly-man-doing-ab-workout-6892537/', license: 'Pexels License', licenseUrl: 'https://www.pexels.com/license/', changes: 'Resized.' },
];
const DIR = 'reports/d1/batch1';

/** The owner's pictures: iPhone 15 only, at CSS pixels so each PNG stays small. */
async function shot(page: Page, name: string, target?: Locator) {
  if (test.info().project.name !== 'iPhone 15') return;
  mkdirSync(DIR, { recursive: true });
  const opts = { path: `${DIR}/${name}.png`, scale: 'css' as const, animations: 'disabled' as const };
  await (target ? target.screenshot(opts) : page.screenshot(opts));
}

async function seedWorkout(page: Page) {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, { sessions: [{ id: SESSION, gymId: gym.id, startedAt: Date.now(), imported: false, exerciseIds: MOVES.map((m) => m.id) }] });
}

/** Every picture in the box finished loading with real pixels (no broken image). */
async function allLoaded(box: Locator, count: number) {
  const imgs = box.locator('img');
  await expect(imgs).toHaveCount(count);
  for (let i = 0; i < count; i++) {
    await expect.poll(() => imgs.nth(i).evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0 && getComputedStyle(el).visibility !== 'hidden')).toBe(true);
  }
}

test('each replaced demo shows in the day list, the workout How to and exercise info', async ({ page }) => {
  const errors = watchErrors(page);
  await seedWorkout(page);

  // The day list: each row's tile is its own photo, not the equipment drawing.
  await page.goto(`./#/workout/${SESSION}`);
  for (const m of MOVES) {
    const tile = page.getByTestId(`row-${m.id}`).getByTestId('thumb');
    await expect(tile, m.id).toHaveAttribute('data-photo', '');
    await expect(tile.locator('svg'), m.id).toHaveCount(0);
    await allLoaded(tile, 2);
  }

  for (const m of MOVES) {
    await page.goto(`./#/workout/${SESSION}/${m.id}`);
    const view = exerciseView(page, m.id);
    await expect(view).toBeVisible();
    const ask = page.getByRole('dialog', { name: 'How do you load this?' });
    if (await ask.isVisible()) {
      await ask.getByRole('button', { name: 'Close', exact: true }).tap();
      await expect(ask).toHaveCount(0);
    }

    // How to: the two frames of the new pictures, loaded; no empty state, no "coming soon".
    await view.getByTestId('howto-chip').tap();
    const demo = view.getByTestId('howto-demo');
    await expect(demo, m.id).toBeVisible();
    await demo.scrollIntoViewIfNeeded();
    await expect(demo.locator('[data-frame]')).toHaveCount(2);
    await allLoaded(demo, 2);
    for (const gone of ['howto-empty', 'howto-no-demo', 'howto-offline']) await expect(view.getByTestId(gone), `${m.id} ${gone}`).toHaveCount(0);
    await shot(page, `${m.id}-workout`);

    // Exercise info: Start and End, both loaded, no "Demo coming soon".
    await view.getByTestId('ex-head').getByRole('button', { name: `How to do ${m.name}` }).tap();
    const sheet = page.getByTestId('exercise-info');
    await expect(sheet).toBeVisible();
    const frames = sheet.getByTestId('info-frames');
    await expect(frames).toBeVisible();
    await allLoaded(frames, 2);
    await expect(frames.locator('img[alt$="start position"]')).toHaveCount(1);
    await expect(frames.locator('img[alt$="end position"]')).toHaveCount(1);
    await expect(sheet.getByTestId('demo-soon')).toHaveCount(0);
    await shot(page, `${m.id}-sheet`);
    await sheet.getByRole('button', { name: 'Back to workout' }).tap();
    await expect(sheet).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('Settings, About credits each source: author, title, licence, changes, and links that open them', async ({ page }) => {
  const errors = watchErrors(page);
  await seedWorkout(page);
  await page.goto('./#/settings');
  const credits = page.getByTestId('demo-credits');
  await credits.scrollIntoViewIfNeeded();
  await expect(credits).toBeVisible();
  for (const m of MOVES) {
    const item = credits.getByTestId(`demo-credit-${m.id}`);
    for (const words of [m.name, m.title, `by ${m.author} on`, m.license, m.changes]) await expect(item, m.id).toContainText(words);
    const source = item.getByRole('link', { name: `Source: ${m.title}` });
    const license = item.getByRole('link', { name: `License: ${m.license}` });
    await expect(source).toHaveAttribute('href', m.source);
    await expect(license).toHaveAttribute('href', m.licenseUrl);
    for (const link of [source, license]) {
      await expect(link).toHaveAttribute('target', '_blank');
      const box = (await link.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(48);
    }
  }
  // A tap on Source opens the source in a new page.
  const [opened] = await Promise.all([
    page.context().waitForEvent('page'),
    page.context().route('https://www.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>source</p>' })).then(() => credits.getByRole('link', { name: 'Source: Seated Cable Chest Press' }).tap()),
  ]);
  await expect.poll(() => opened.url()).toBe(MOVES[0]!.source);
  await opened.close();
  await shot(page, 'settings-credits', credits);

  // The largest text: the credits wrap, nothing scrolls sideways, every link still a 48 pt target.
  await largestText(page);
  await credits.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  for (const link of await credits.getByRole('link').all()) {
    const box = (await link.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
  expect(errors).toEqual([]);
});
