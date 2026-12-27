// A picker at a gym with no rack: "Set them in Settings" opens that gym's equipment at the rack (not You),
// and Back comes back to the exercise, once: the next Back is the workout's list, with no dead press.
import { expect, test, type Page } from './fixtures';
import { touchSwipe } from './helpers/touchSwipe';
import { dbAll, dbPut, navIdle, quickWith, watchErrors } from './workout-helpers';

type Gym = { id: string; isActive: boolean; dumbbellRange: unknown; equipment: string[] };
const ID = 'dumbbell-bench-press';

test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'iPhone 15 and iPhone SE'));

const picker = (page: Page) => page.getByRole('dialog', { name: 'Pick the weight' });
async function openPicker(page: Page) {
  await page.getByTestId(`exercise-${ID}`).getByTestId('weight-cell').first().tap();
  await expect(picker(page)).toHaveAttribute('data-state', 'open');
}

/** A workout open on the dumbbell exercise (from its list), its picker up, at a gym whose rack was never given. */
async function pickerWithNoRack(page: Page): Promise<Gym> {
  await page.goto('./');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  const gym = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, { gyms: [{ ...gym, dumbbellRange: null }] });
  await page.reload();
  await quickWith(page, [['dumbbell bench', 'Dumbbell Bench Press'], ['goblet', 'Kettlebell Goblet Squat']]);
  await page.getByTestId(`row-${ID}`).tap();
  await openPicker(page);
  return gym;
}

test('opens the gym’s equipment at the rack; the rack typed there is in the picker on return', async ({ page }) => {
  const errors = watchErrors(page);
  const gym = await pickerWithNoRack(page);
  const exercise = page.url();
  await picker(page).getByRole('link', { name: 'Set them in Settings' }).tap();
  await expect(page).toHaveURL(new RegExp(`#/settings/gyms/${gym.id}/equipment$`));
  await expect(page.getByTestId('range-min')).toBeInViewport();
  await expect(page.getByTestId('range-min')).toBeFocused();
  for (const [field, value] of [['min', '5'], ['max', '50'], ['step', '5']] as const) await page.getByTestId(`range-${field}`).fill(value);
  await expect.poll(async () => (await dbAll<Gym>(page, 'gyms')).find((g) => g.id === gym.id)!.dumbbellRange).toEqual({ min: 5, max: 50, step: 5 });

  await page.getByRole('link', { name: 'Back to workout' }).tap();
  await expect(page).toHaveURL(exercise);
  await expect(picker(page)).toHaveCount(0);
  await openPicker(page);
  await expect(picker(page).getByRole('option')).toHaveCount(10);
  expect(errors).toEqual([]);
});

test('the phone’s own Back returns to the exercise, and one more leaves it', async ({ page }) => {
  await pickerWithNoRack(page);
  const exercise = page.url();
  await picker(page).getByRole('link', { name: 'Set them in Settings' }).tap();
  await expect(page.getByTestId('gym-equipment')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(exercise);
  await expect(page.getByTestId(`exercise-${ID}`)).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId(`row-${ID}`)).toBeVisible();
});

test('after a reload on the equipment, Back still goes to the exercise', async ({ page }) => {
  await pickerWithNoRack(page);
  const exercise = page.url();
  await picker(page).getByRole('link', { name: 'Set them in Settings' }).tap();
  await expect(page.getByTestId('gym-equipment')).toBeVisible();
  await page.reload();
  await page.getByRole('link', { name: 'Back to workout' }).tap();
  await expect(page).toHaveURL(exercise);
  await expect(page.getByTestId(`exercise-${ID}`)).toBeVisible();
});

test('the edge swipe back has the exercise under the finger, writes nothing by itself, and lands on it', async ({ page }) => {
  const errors = watchErrors(page);
  await pickerWithNoRack(page);
  const exercise = page.url();
  await picker(page).getByRole('link', { name: 'Set them in Settings' }).tap();
  await expect(page.getByTestId('gym-equipment')).toBeVisible();
  await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
  await navIdle(page);
  const under = page.locator('[inert] [data-workout-screen]');
  // Held part way: the finger is still down while the screen under it is looked at.
  const held = touchSwipe(page, { x: 8, y: 300, dx: 60, dy: 0, steps: 60, stepMs: 25 });
  await expect(under.getByTestId(`exercise-${ID}`)).toBeVisible();
  await expect(under.getByRole('button', { name: 'Back to the list', includeHidden: true })).toBeVisible();
  await held;
  await expect(under).toHaveCount(0);
  await expect(page.getByTestId('gym-equipment')).toBeVisible();
  expect(await dbAll(page, 'sets')).toEqual([]);

  await touchSwipe(page, { x: 8, y: 300, dx: 260, dy: 0, steps: 10, stepMs: 16 });
  await expect(page).toHaveURL(exercise);
  await expect(page.getByTestId(`exercise-${ID}`)).toBeVisible();
  await openPicker(page);
  expect(errors).toEqual([]);
});

test('a rest that ends while the finger holds the swipe makes no sound and no vibration', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __noise: string[]; AudioContext: unknown; webkitAudioContext: unknown };
    w.__noise = [];
    const param = { value: 0, setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined };
    w.AudioContext = w.webkitAudioContext = class {
      state = 'running';
      currentTime = 0;
      destination = {};
      resume = () => Promise.resolve();
      createGain = () => ({ gain: param, connect: (to: unknown) => to });
      createOscillator = () => ({ type: '', frequency: param, connect: (to: unknown) => to, start: () => void w.__noise.push('tone'), stop: () => undefined });
    };
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: () => (w.__noise.push('buzz'), true) });
  });
  await pickerWithNoRack(page);
  const sessionId = /workout\/([^/]+)/.exec(page.url())![1]!;
  await picker(page).getByRole('link', { name: 'Set them in Settings' }).tap();
  await expect(page.getByTestId('gym-equipment')).toBeVisible();
  await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
  await navIdle(page);
  await page.evaluate((id) => {
    const now = Date.now();
    localStorage.setItem('anygym-rest', JSON.stringify({ sessionId: id, endsAt: now + 8000, totalSec: 8 }));
  }, sessionId);
  await page.reload();
  await expect(page.getByTestId('gym-equipment')).toBeVisible();
  await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
  const held = touchSwipe(page, { x: 8, y: 300, dx: 60, dy: 0, steps: 400, stepMs: 25 });
  const rest = page.locator('[inert]').getByTestId('rest-timer');
  await expect(rest).toHaveAttribute('data-done', 'false');
  await expect(rest).toHaveAttribute('data-done', 'true');
  await held;
  expect(await page.evaluate(() => (window as unknown as { __noise: string[] }).__noise)).toEqual([]);
});
