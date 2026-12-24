// PLAN D1: every replaced demo (an entry in src/data/demoCredits.json: batch 1, then the moves of
// batches 2 to 4 that passed the gate) shows its pictures in the day list, the workout's How to
// section and exercise info, both frames loaded, never the equipment drawing in their place; and
// Settings, About credits each source. Held moves stay hidden (tests/demo-review-d0.spec.ts).
import { mkdirSync, readFileSync } from 'node:fs';
import { test, expect, type Locator, type Page } from './fixtures';
import { dbAll, dbPut, exerciseView, watchErrors } from './workout-helpers';
import { largestText } from './helpers/largeText';

type Credit = { exercise: string; title: string; author: string; site: string; sourceUrl: string; license: string; licenseUrl: string; changes: string };
const credits = (JSON.parse(readFileSync('src/data/demoCredits.json', 'utf8')) as { credits: Record<string, Credit> }).credits;
const MOVES = Object.entries(credits).map(([id, c]) => ({ id, name: c.exercise, author: c.author, title: c.title, source: c.sourceUrl, license: c.license, licenseUrl: c.licenseUrl, changes: `${c.changes.charAt(0).toUpperCase()}${c.changes.slice(1)}.` }));
const BATCH1 = ['Cable_Chest_Press', 'Machine_Bicep_Curl'];
const SESSION = 'd1-demos';
/** Batch 1's pictures stay where the owner saw them; batches 2 to 4: one sheet picture per move. */
const dirFor = (id: string) => (BATCH1.includes(id) ? 'reports/d1/batch1' : 'reports/d1/batch2-4');

test('ten replaced demos are credited', () => {
  expect(MOVES.map((m) => m.id).sort()).toEqual(['Butterfly', 'Cable_Chest_Press', 'Dead_Bug', 'Dumbbell_Lunges', 'Dumbbell_Rear_Lunge', 'Dumbbell_Step_Ups', 'Machine_Bicep_Curl', 'Romanian_Deadlift', 'Standing_Barbell_Calf_Raise', 'Sumo_Deadlift']);
});

/**
 * The owner's pictures: iPhone 15 only, at CSS pixels so each PNG stays small. They are written to
 * reports/d1/ only on a record run (D1_RECORD=1 npx playwright test tests/demos-d1.spec.ts
 * --project="iPhone 15"), like the other record specs (PW_REC, PERF1_RECORD); an ordinary run writes
 * them to its own test output folder and never touches a tracked file.
 */
async function shot(page: Page, dir: string, name: string, target?: Locator) {
  if (test.info().project.name !== 'iPhone 15') return;
  const record = process.env.D1_RECORD === '1';
  const path = record ? `${dir}/${name}.png` : test.info().outputPath(`${name}.png`);
  if (record) mkdirSync(dir, { recursive: true });
  const opts = { path, scale: 'css' as const, animations: 'disabled' as const };
  await (target ? target.screenshot(opts) : page.screenshot(opts));
}

async function seedWorkout(page: Page, ids: string[]) {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, { sessions: [{ id: SESSION, gymId: gym.id, startedAt: Date.now(), imported: false, exerciseIds: ids }] });
}

/** Every picture in the box finished loading with real pixels (no broken image). */
async function allLoaded(box: Locator, count: number) {
  const imgs = box.locator('img');
  await expect(imgs).toHaveCount(count);
  for (let i = 0; i < count; i++) {
    await expect.poll(() => imgs.nth(i).evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0 && getComputedStyle(el).visibility !== 'hidden')).toBe(true);
  }
}

for (const m of MOVES) {
  test(`${m.name}: its replaced demo shows in the day list, the workout How to and exercise info`, async ({ page }) => {
    const errors = watchErrors(page);
    await seedWorkout(page, [m.id]);

    // The day list: the row's tile is its own photo, not the equipment drawing.
    await page.goto(`./#/workout/${SESSION}`);
    const tile = page.getByTestId(`row-${m.id}`).getByTestId('thumb');
    await expect(tile).toHaveAttribute('data-photo', '');
    await expect(tile.locator('svg')).toHaveCount(0);
    await allLoaded(tile, 2);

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
    await expect(demo).toBeVisible();
    await demo.scrollIntoViewIfNeeded();
    await expect(demo.locator('[data-frame]')).toHaveCount(2);
    await allLoaded(demo, 2);
    for (const gone of ['howto-empty', 'howto-no-demo', 'howto-offline']) await expect(view.getByTestId(gone), gone).toHaveCount(0);
    if (BATCH1.includes(m.id)) await shot(page, dirFor(m.id), `${m.id}-workout`);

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
    await shot(page, dirFor(m.id), `${m.id}-sheet`);
    await sheet.getByRole('button', { name: 'Back to workout' }).tap();
    await expect(sheet).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('Settings, About credits each source: author, title, licence, changes, and links that open them', async ({ page }) => {
  const errors = watchErrors(page);
  await seedWorkout(page, []);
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
      // Opens the page in a new tab, as settings-7.2 checks its links (WebKit's test browser opens no popup on a tap).
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      const box = (await link.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(48);
    }
  }
  await shot(page, 'reports/d1/batch2-4', 'settings-credits', credits);

  // The largest text: the credits wrap, nothing scrolls sideways, every link still a 48 pt target.
  await largestText(page);
  await credits.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // The list is long now: every link scrolls into view in turn, the last one included.
  const links = await credits.getByRole('link').all();
  expect(links.length).toBe(MOVES.length * 2);
  for (const link of links) {
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeInViewport();
    const box = (await link.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
  expect(errors).toEqual([]);
});
