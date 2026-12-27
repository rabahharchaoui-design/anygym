// GitHub issue #49: the Plan tab's own read of the saved plans fails while the registry and the plan in
// use read fine. A failed list is said with Try again, never a missing section (SPEC 13.1: no false empty
// state), the last known rows stay, and nothing stored changes.
import { expect, test, type Page } from './fixtures';
import { dbAll, dbPut, navIdle, shotOn, usePlan } from './workout-helpers';

type PlanRow = { id: string; source: string; createdAt: number; definition: Record<string, unknown> };
type Seam = { __failPlans?: boolean; __plansFailed?: number };

const LIST_FAILED = 'Could not read your saved plans';
const mineRows = (page: Page) => page.locator('[data-testid^="plan-mine"]');
const mineIds = (page: Page) => mineRows(page).evaluateAll((rows) => rows.map((r) => r.getAttribute('data-testid')!.slice('plan-'.length)));
const sectionTitle = (page: Page) => page.getByRole('heading', { name: /^Your plans?$/ });
const listError = (page: Page) => page.getByTestId('load-error');
const failing = (page: Page, on: boolean) => page.evaluate((v) => void ((window as unknown as Seam).__failPlans = v), on);
const failures = (page: Page) => page.evaluate(() => (window as unknown as Seam).__plansFailed ?? 0);
const stored = async (page: Page) => ({ plans: await dbAll(page, 'plans'), planState: await dbAll(page, 'planState') });

/** While the page's flag is set, every cursor on the plans table fails (off at each start, so the registry loads). */
const addPlansFault = (page: Page) =>
  page.addInitScript(() => {
    const original = IDBObjectStore.prototype.openCursor;
    IDBObjectStore.prototype.openCursor = function (...args) {
      const w = window as unknown as Seam;
      if (this.name === 'plans' && w.__failPlans) {
        w.__plansFailed = (w.__plansFailed ?? 0) + 1;
        throw new DOMException('injected saved plans list failure', 'UnknownError');
      }
      return original.apply(this, args);
    };
  });

/** Answers the questions with a generated plan and lands on Today: the plan is saved and in use. */
async function madePlan(page: Page): Promise<PlanRow> {
  await page.goto('./');
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'goal');
  await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({
    step: 'reveal', answers: {
      goal: 'muscle', goals: ['muscle'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' },
      focusPicks: ['balance'], experience: '3y', days: 4, minutes: 60, place: 'full', equipmentFor: 'full', style: 'mix', cardio: 'little',
    },
  })));
  await page.reload();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'reveal');
  await navIdle(page);
  await page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  await page.getByTestId('tour-skip').tap();
  return (await dbAll<PlanRow>(page, 'plans')).find((p) => p.source === 'generated')!;
}

/** The same definition saved under another id, `minutes` before the first. */
const copyOf = (plan: PlanRow, id: string, minutes: number): PlanRow => ({ ...plan, id, createdAt: plan.createdAt - minutes * 60_000, definition: { ...plan.definition, id } });

async function useCurated(page: Page) {
  await page.getByTestId('tab-plan').tap();
  await page.getByTestId('plan-five-day-split').tap();
  await page.getByRole('button', { name: 'Use this plan' }).tap();
  await expect(page).toHaveURL(/#\/$/);
}

/** A new app run on Today with every start read done (the plan registry too), then the fault is on. */
async function startThenFail(page: Page) {
  await page.goto('./#/');
  await page.reload();
  await expect(page.getByTestId('day-card-title')).toBeVisible();
  await failing(page, true);
}

test.describe('with plans made from the answers', () => {
  test.use({ intake: 'fresh' });

  test('a first list read that fails says so with Try again; the plans come back once and can be picked @matrix', async ({ page }) => {
    await addPlansFault(page);
    const made = await madePlan(page);
    await useCurated(page);
    await dbPut(page, { plans: [copyOf(made, 'mine-older', 10), copyOf(made, 'mine-oldest', 20)] });
    const before = await stored(page);
    await startThenFail(page);
    await page.getByTestId('tab-plan').tap();
    await expect(page.getByTestId('plan-line')).toContainText("You're on:");
    await expect.poll(() => failures(page), { message: 'the list read was failed' }).toBeGreaterThan(0);
    await expect(sectionTitle(page)).toBeVisible();
    await expect(listError(page)).toHaveCount(1);
    await expect(listError(page)).toContainText(LIST_FAILED);
    // A Try again that fails too still says so.
    const failed = await failures(page);
    await listError(page).getByRole('button', { name: 'Try again' }).tap();
    await expect.poll(() => failures(page)).toBeGreaterThan(failed);
    await expect(listError(page)).toContainText(LIST_FAILED);
    expect(await stored(page)).toEqual(before);

    await failing(page, false);
    await listError(page).getByRole('button', { name: 'Try again' }).tap();
    await expect(listError(page)).toHaveCount(0);
    // Newest first, each once.
    await expect.poll(() => mineIds(page)).toEqual([made.id, 'mine-older', 'mine-oldest']);
    expect(await stored(page)).toEqual(before);
    await page.getByTestId(`plan-${made.id}`).tap();
    await page.getByRole('button', { name: 'Use this plan' }).tap();
    await expect(page).toHaveURL(/#\/$/);
    expect(await dbAll(page, 'planState')).toMatchObject([{ planId: made.id }]);
  });

  test('every live read fails: one line, and its Try again brings the made plans back too', async ({ page }) => {
    const made = await madePlan(page);
    await useCurated(page);
    await page.reload();
    await expect(page.getByTestId('day-card-title')).toBeVisible();
    await page.evaluate(() => void ((window as unknown as { __anygymFailReads: boolean }).__anygymFailReads = true));
    await page.getByTestId('tab-plan').tap();
    await expect(listError(page)).toHaveCount(1);
    await expect(listError(page)).toContainText('Could not read your plan');
    await page.evaluate(() => void ((window as unknown as { __anygymFailReads: boolean }).__anygymFailReads = false));
    await listError(page).getByRole('button', { name: 'Try again' }).tap();
    await expect(listError(page)).toHaveCount(0);
    await expect.poll(() => mineIds(page)).toEqual([made.id]);
  });

  test('a made plan in use stays listed beside the error; the second saved plan comes back with it', async ({ page }) => {
    await addPlansFault(page);
    const made = await madePlan(page);
    await dbPut(page, { plans: [copyOf(made, 'mine-older', 10)] });
    await startThenFail(page);
    await page.getByTestId('tab-plan').tap();
    await expect(listError(page)).toContainText(LIST_FAILED);
    expect(await mineIds(page)).toEqual([made.id]);
    await mineRows(page).last().scrollIntoViewIfNeeded();
    await shotOn(page, 'issue-49', 'list-read-failed', ['iPhone SE', 'iPhone 15']);
    await failing(page, false);
    await listError(page).getByRole('button', { name: 'Try again' }).tap();
    await expect.poll(() => mineIds(page)).toEqual([made.id, 'mine-older']);
    await expect(listError(page)).toHaveCount(0);
  });

  test('a list read before keeps its rows when the next day\'s read fails, also after a failed Try again', async ({ page }) => {
    await addPlansFault(page);
    const made = await madePlan(page);
    await useCurated(page);
    await dbPut(page, { plans: [copyOf(made, 'mine-older', 10)] });
    await page.reload();
    await page.getByTestId('tab-plan').tap();
    await expect.poll(() => mineIds(page)).toEqual([made.id, 'mine-older']);
    await expect(listError(page)).toHaveCount(0);
    await page.getByTestId('tab-today').tap();
    await expect(page.getByTestId('day-card-title')).toBeVisible();
    // A kept list from another day is read again, and that read fails.
    await page.clock.setFixedTime(Date.now() + 86_400_000);
    await failing(page, true);
    await page.getByTestId('tab-plan').tap();
    await expect(listError(page)).toContainText(LIST_FAILED);
    expect(await mineIds(page)).toEqual([made.id, 'mine-older']);
    const failed = await failures(page);
    await listError(page).getByRole('button', { name: 'Try again' }).tap();
    await expect.poll(() => failures(page)).toBeGreaterThan(failed);
    await expect(listError(page)).toContainText(LIST_FAILED);
    expect(await mineIds(page)).toEqual([made.id, 'mine-older']);
    await failing(page, false);
    await listError(page).getByRole('button', { name: 'Try again' }).tap();
    await expect(listError(page)).toHaveCount(0);
    expect(await mineIds(page)).toEqual([made.id, 'mine-older']);
  });
});

test('no made plans and a good read: no error and no empty section', async ({ page }) => {
  await usePlan(page);
  await page.goto('./#/plans');
  await expect(page.getByTestId('plan-line')).toContainText("You're on:");
  await expect(page.getByRole('heading', { name: 'All plans' })).toBeVisible();
  await expect(listError(page)).toHaveCount(0);
  await expect(sectionTitle(page)).toHaveCount(0);
});
