// Issue 21, second review: a backup with a gym but no answers. The restored gym IS the place: never asked about,
// never written to, and the reveal, the plan and the first workout hold only what it can do.
import { expect, test, type Page } from './fixtures';
import { largestTextFor, measureFit } from './helpers/fit';
import { backupOfOldPhone, jsonFile, openPicker, welcome, type G } from './helpers/welcomeRestore';
import { dbAll, navIdle, watchErrors } from './workout-helpers';

test.use({ intake: 'fresh' });

/** A garage with dumbbells and nothing else, in kg. */
const GARAGE = { name: 'Garage', type: 'home', place: 'home', unit: 'kg', equipment: ['dumbbells'], dumbbellRange: { min: 2, max: 40, step: 2 }, stackStep: 2.5, plateInventory: [{ weight: 20, enabled: true }], equipmentCheckedAt: 1000 };
const intake = (page: Page) => page.getByTestId('intake');

async function restoreGym(page: Page, own: Record<string, unknown> = GARAGE) {
  const text = await backupOfOldPhone(page, true, own);
  await welcome(page);
  await (await openPicker(page)).setFiles(jsonFile(text));
  await page.getByTestId('restore-new-phone').tap();
  await expect(page.getByRole('dialog', { name: 'Restore backup' })).toHaveCount(0);
  await expect(page.getByText(/^Backup restored\./)).toBeVisible();
}

/** Answers every question that is asked, in any order: full gym where one asks for the place. Returns what was asked. */
async function answerAll(page: Page): Promise<string[]> {
  const asked: string[] = [];
  const picks: Record<string, string> = { goal: 'fat_loss', experience: '3y', days: '3', minutes: '60', place: 'full' };
  const single = ['experience', 'days', 'minutes', 'place'];
  const skips = ['focus', 'weekdays', 'style', 'easyOn', 'exercises', 'about'];
  for (let i = 0; i < 20; i++) {
    await navIdle(page);
    const step = (await intake(page).getAttribute('data-step'))!;
    if (step === 'reveal') return asked;
    asked.push(step);
    if (picks[step]) await page.getByTestId(`q-${step}-${picks[step]}`).tap();
    if (skips.includes(step)) await page.getByTestId('skip').tap();
    else if (!single.includes(step)) await page.getByTestId('intake-cta').locator('button[data-variant="primary"]').tap();
    await expect(intake(page)).not.toHaveAttribute('data-step', step);
  }
  throw new Error(`no reveal after ${asked.join(', ')}`);
}

test('a dumbbell gym restored without answers: the plan and the first workout hold nothing it cannot do', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await restoreGym(page);
  const restored = await dbAll<G>(page, 'gyms');
  expect(restored).toMatchObject([{ id: 'old-gym', ...GARAGE }]);
  const asked = await answerAll(page);

  // The reveal's words are about this gym.
  await expect(page.getByTestId('reveal-reason')).toContainText('Built to lose fat: 3 days');
  await expect(page.getByTestId('reveal-reason')).toContainText('home friendly');
  await expect(intake(page)).not.toContainText(/treadmill|full gym/i);
  await page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  await page.getByTestId('welcome-tour').getByRole('button', { name: 'Skip' }).tap();
  await expect(page.locator('main').last()).not.toContainText(/treadmill|Nothing fits|Swapped/i);

  // Nothing about it was asked, nor written; the profile follows its kg.
  expect(asked).not.toContain('place');
  expect(asked).not.toContain('equipment');
  expect(await dbAll<G>(page, 'gyms')).toEqual(restored);
  const [me] = await dbAll<{ defaultUnit: string; intakeDoneAt: number; intake: Record<string, unknown> }>(page, 'profile');
  expect(me).toMatchObject({ defaultUnit: 'kg', intakeDoneAt: expect.any(Number), intake: { place: 'home', equipment: ['dumbbells'], units: { weight: 'kg' } } });
  expect(me!.intake).not.toHaveProperty('gymKept');

  await expect(page.getByTestId('day-card-title')).toContainText('Day 1 ·');
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page).toHaveURL(/#\/workout\//);
  await expect(page.locator('[data-testid^="row-"]').first()).toBeVisible();
  await expect(page.getByTestId('finisher')).toContainText('Bodyweight circuit');
  await expect(page.locator('body')).not.toContainText(/treadmill|Nothing fits|Swapped/i);
  expect(errors).toEqual([]);
});

test('kg or lb is the gym\'s and is not asked; a reload and Back never bring the place question in', async ({ page }) => {
  await restoreGym(page);
  // At once: an app closed right after the restore opens on the same questions.
  await page.reload();
  await expect(intake(page)).toHaveAttribute('data-step', 'goal');
  await page.getByTestId('q-goal-muscle').tap();
  await page.getByTestId('intake-cta').locator('button[data-variant="primary"]').tap();
  await expect(intake(page)).toHaveAttribute('data-step', 'units');
  await navIdle(page);
  await expect(page.getByTestId('units-body')).toBeVisible();
  await expect(page.getByTestId('units-distance')).toBeVisible();
  await expect(page.getByTestId('units-weight')).toHaveCount(0);
  // Answers given for another place before the restore, in a draft left at the place question: the gym wins.
  await page.evaluate(() => {
    const draft = { step: 'place', answers: { goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in' }, experience: '3y', days: 3, minutes: 45, place: 'full', equipment: ['treadmill'] } };
    localStorage.setItem('anygym.intakeDraft', JSON.stringify(draft));
  });
  await page.reload();
  await expect(intake(page)).toHaveAttribute('data-step', 'style');
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  await expect(intake(page)).toHaveAttribute('data-step', 'minutes');
});

test('after the restore the first screen says what is left, and the first goal stays in view @matrix', async ({ page }) => {
  await restoreGym(page);
  const line = page.getByTestId('intake-line');
  await expect(line).toHaveText('Backup restored. Next: goal, level, days.');
  const goal = page.locator('[data-testid^="q-goal-"]').first();
  const r = await measureFit(page);
  expect(r.under).toEqual([]);
  if (test.info().project.name !== '320 floor') expect(r.content, `content ${r.content} in ${r.clientHeight}`).toBeLessThanOrEqual(r.clientHeight + 1);
  await expect(line).toBeInViewport({ ratio: 1 });
  await expect(goal).toBeInViewport({ ratio: 1 });
  /** The first goal, whole, above the pinned button. */
  const clear = async () => (await goal.boundingBox())!.y + (await goal.boundingBox())!.height <= (await page.getByTestId('intake-cta').boundingBox())!.y;
  expect(await clear()).toBe(true);
  const undo = await largestTextFor(page);
  await expect(line).toBeInViewport({ ratio: 1 });
  expect(await clear(), 'the first goal, largest text').toBe(true);
  await undo();
});
