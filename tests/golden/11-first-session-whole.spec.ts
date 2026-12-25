// GOLDEN 11 (PLAN 7.5): a new person's whole first session. The questions, the offered plan, every set of
// Day 1 with each weight picked the way its screen asks, Finish, Today, History, and a reload. The totals
// are worked out here from the weights and reps this person enters, never with the app's own math.
import { expect, test, type Locator, type Page } from '../fixtures';
import type { WorkoutSet } from '../../src/db/types';
import { classicPlanIntake } from '../helpers/freshIntake';
import { checkCurrent, dbAll, exerciseView, loggedRows, pastDoubleTap, pickPin, watchTaps } from '../workout-helpers';

test.describe.configure({ retries: 0 });
test.use({ intake: 'fresh' });

const plate = (picker: Locator, lb: number) => picker.getByRole('button', { name: `Add ${lb} lb plate to each side`, exact: true }).tap();

/** Day 1 of the Classic 5 Day Split as this person does it: `lb` is what one rep moves (both dumbbells, both sides). */
const DAY: Array<{ id: string; sets: number; reps?: number; seconds?: number; lb?: number; pick?: (picker: Locator) => Promise<void> }> = [
  { id: 'static-quadricep-stretch', sets: 1, seconds: 45 },
  { id: 'dynamic-hip-flexor-stretch', sets: 1, seconds: 45 },
  { id: 'static-proximal-hamstring-stretch', sets: 1, seconds: 45 },
  { id: 'static-pigeon-stretch', sets: 1, seconds: 45 },
  // The 45 lb bar and a 25 on each side.
  { id: 'barbell-back-squat', sets: 4, reps: 8, lb: 95, pick: (p) => plate(p, 25) },
  // A plate machine: it asks for the starting weight first ("Plates only": 0), then a 45 on each side.
  {
    id: 'angled-machine-leg-press',
    sets: 3,
    reps: 8,
    lb: 90,
    pick: async (p) => {
      await expect(p.getByRole('button', { name: 'Done', exact: true })).toBeDisabled();
      await p.getByRole('button', { name: 'Plates only', exact: true }).tap();
      await plate(p, 45);
    },
  },
  // Weight stacks: the first pin asks how the machine goes up; the answer picks the pin.
  {
    id: 'machine-lying-leg-curl',
    sets: 3,
    reps: 10,
    lb: 40,
    pick: async (p) => {
      await expect(p.getByText("First, confirm this machine's weight steps.")).toBeVisible();
      await pickPin(p, 'Pin at 40 lb', 5);
    },
  },
  { id: 'machine-seated-leg-extension', sets: 3, reps: 10, lb: 50, pick: (p) => pickPin(p, 'Pin at 50 lb', 10) },
  // A 20 in each hand.
  { id: 'dumbbell-walking-lunge', sets: 3, reps: 20, lb: 40, pick: (p) => p.getByRole('option', { name: '20 lb', exact: true }).tap() },
  { id: 'barbell-straight-leg-romanian-deadlift', sets: 3, reps: 10, lb: 135, pick: (p) => plate(p, 45) },
  { id: 'lying-straight-leg-raise', sets: 3, reps: 15 },
  { id: 'decline-bench-sit-up', sets: 3, reps: 15 },
  { id: 'elbow-plank', sets: 3, seconds: 60 },
  { id: 'plate-russian-twist', sets: 3, reps: 20, lb: 25, pick: (p) => p.getByRole('option', { name: '25 lb', exact: true }).tap() },
  { id: 'cross-body-mountain-climber', sets: 3, reps: 20 },
  { id: 'curl-up-crunch', sets: 3, reps: 15 },
];
// 4 stretches + 4 squat sets + 11 moves x 3 = 41 sets.
const SETS = '41';
// squat 95x8x4 = 3040, leg press 90x8x3 = 2160, curl 40x10x3 = 1200, extension 50x10x3 = 1500,
// lunge 40x20x3 = 2400, deadlift 135x10x3 = 4050, twist 25x20x3 = 1500: 15,850 lb. Holds and
// bodyweight moves lift no known weight.
const TOTAL = '15,850 lb';

/** One exercise from the day list: its weight when it has one, then every set's check. */
async function doExercise(page: Page, e: (typeof DAY)[number]) {
  await page.getByTestId(`row-${e.id}`).tap();
  const view = exerciseView(page, e.id);
  await expect(view.getByTestId('set-todo')).toHaveCount(e.sets);
  if (e.pick) {
    await expect(checkCurrent(view), 'no set without a weight').toBeDisabled();
    await view.getByTestId('weight-cell').first().tap();
    const picker = page.getByRole('dialog', { name: 'Pick the weight', exact: true });
    await e.pick(picker);
    await picker.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(picker).toHaveCount(0);
  }
  for (let n = 1; n <= e.sets; n++) {
    await pastDoubleTap(page);
    await checkCurrent(view).tap();
    await expect(loggedRows(view)).toHaveCount(n);
    if (e.id === 'barbell-back-squat' && n === 1) await expect(page.getByTestId('rest-timer')).toBeVisible();
  }
  await page.getByRole('button', { name: 'Back to the list' }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
}

const byOrder = async (page: Page) => (await dbAll<WorkoutSet>(page, 'sets')).sort((a, b) => a.order - b.order);

async function historyTellsIt(page: Page) {
  await expect(page.getByTestId('history-row')).toHaveCount(1);
  await expect(page.getByTestId('history-row')).toContainText('Legs (hamstring focus)');
  await expect(page.getByTestId('history-row')).toContainText(`${SETS} sets`);
}
async function detailTellsIt(page: Page) {
  await expect(page.getByTestId('history-meta')).toContainText(`${SETS} sets`);
  await expect(page.getByTestId('history-meta')).toContainText(`${TOTAL} lifted`);
  await expect(page.getByTestId('history-set')).toHaveCount(Number(SETS));
}

test('golden: a new person, the questions to a whole Day 1, finished, in History, after a reload too', async ({ page }) => {
  test.setTimeout(240_000);
  await classicPlanIntake(page);
  await expect(page.getByTestId('day-card-title')).toContainText('Day 1 · Legs (hamstring focus)');
  await expect(page.getByTestId('week-goal-headline')).toHaveText('0 of 5 this week');
  await page.getByRole('region', { name: "Today's plan day" }).getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await watchTaps(page);

  for (const e of DAY) await test.step(e.id, () => doExercise(page, e));

  // What was saved is what this person did, set by set.
  const saved = await byOrder(page);
  expect(saved.map((s) => [s.exerciseId, s.reps ?? null, s.seconds ?? null, s.kind])).toEqual(DAY.flatMap((e) => Array.from({ length: e.sets }, () => [e.id, e.reps ?? null, e.seconds ?? null, 'work'])));

  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await expect(page.getByTestId('finish-sets')).toHaveText(SETS);
  await expect(page.getByTestId('finish-total')).toHaveText(TOTAL);
  await expect(page.getByTestId('finish-week-count')).toContainText('1');
  await expect(page.getByTestId('finish-next')).toContainText('Chest and triceps');
  await page.getByRole('button', { name: 'Done', exact: true }).tap();

  // Today: one more workout in the week, and the next day is up.
  const todayMovedOn = async () => {
    await expect(page.getByTestId('week-goal-headline')).toHaveText('1 of 5 this week');
    await expect(page.getByTestId('day-card-title')).toContainText('Day 2 · Chest and triceps');
  };
  await todayMovedOn();

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'History', exact: true }).tap();
  await historyTellsIt(page);
  await page.getByTestId('history-row').tap();
  await detailTellsIt(page);

  // Closed and opened again: nothing is lost.
  await page.reload();
  await detailTellsIt(page);
  await page.goto('./#/history');
  await historyTellsIt(page);
  await page.goto('./#/');
  await todayMovedOn();
  expect(await byOrder(page)).toEqual(saved);
});
