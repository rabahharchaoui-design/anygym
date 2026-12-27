import { test, expect, type Page } from './fixtures';
import { dbAll, dbPut, navIdle, usePlan } from './workout-helpers';

// Seen Dec 26: a redo left without picking a plan had already switched the gym to kg. A redo writes
// nothing but its own draft until "Use this plan"; leaving the reveal by any way changes no table.
const step = (page: Page, name: string) => expect(page.getByTestId('intake')).toHaveAttribute('data-step', name);
const next = (page: Page) => page.getByTestId('intake-cta').locator('button[data-variant="primary"]').tap();
const DRAFT = 'anygym.intakeRedoDraft';

/** Every table, whole, without the redo's own draft. */
async function dump(page: Page): Promise<Record<string, unknown[]>> {
  const names = await page.evaluate(() => new Promise<string[]>((resolve, reject) => {
    const req = indexedDB.open('anygym');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const all = Array.from(req.result.objectStoreNames);
      req.result.close();
      resolve(all);
    };
  }));
  const out: Record<string, unknown[]> = {};
  for (const name of names) out[name] = (await dbAll(page, name)).filter((r) => name !== 'kv' || r.key !== DRAFT);
  return out;
}

const tables = (d: Record<string, unknown[]>) => ({ gyms: d.gyms, profile: d.profile, plans: d.plans, planState: d.planState });

test('a redo that changes unit, place and equipment writes nothing until Use this plan, however it is left', async ({ page, context }) => {
  test.setTimeout(90_000);
  await usePlan(page);
  await dbPut(page, { profile: [{ id: 'me', createdAt: 1, defaultUnit: 'lb', distanceUnit: 'mi', measureUnit: 'in', intakeDoneAt: 1, intake: {
    goal: 'muscle', goals: ['muscle'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, focusPicks: ['balance'], experience: '3y', days: 5, minutes: 75, place: 'full', equipmentFor: 'full', style: 'mix', cardio: 'little',
  } }] });
  await page.reload();
  await expect(page.getByTestId('day-card-title')).toBeVisible();
  const before = await dump(page);
  const body = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /body/i.test(k)).sort()));

  await page.goto('./#/welcome?redo=1');
  await step(page, 'goal');
  await next(page);
  await step(page, 'units');
  await page.getByTestId('units-weight').getByRole('radio', { name: 'kg' }).tap();
  await next(page);
  await step(page, 'focus');
  await next(page);
  await step(page, 'experience');
  await page.getByTestId('q-experience-3y').tap();
  await step(page, 'days');
  await page.getByTestId('q-days-4').tap();
  await step(page, 'weekdays');
  await page.getByTestId('skip').tap();
  await step(page, 'minutes');
  await page.getByTestId('q-minutes-45').tap();
  await step(page, 'place');
  await page.getByTestId('q-place-hotel').tap();
  await step(page, 'equipment');
  await page.getByTestId('equip-bike').tap();
  await next(page);
  await step(page, 'style');
  await page.getByTestId('q-style-mix').tap();
  await step(page, 'cardio');
  await next(page);
  await step(page, 'easyOn');
  await page.getByTestId('skip-rest').tap();
  await step(page, 'reveal');
  await navIdle(page);
  await expect(page.getByTestId('reveal-reason')).toContainText('hotel friendly');

  const unchanged = async (p: Page, how: string) => {
    const now = await dump(p);
    expect(tables(now), how).toEqual(tables(before));
    expect(now, how).toEqual(before);
    expect(await p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /body/i.test(k)).sort())), how).toBe(body);
  };
  const comeBack = async (p: Page) => {
    await p.goto('./#/welcome?redo=1');
    await step(p, 'reveal');
    await navIdle(p);
    await expect(p.getByTestId('reveal-reason')).toContainText('hotel friendly');
  };
  await unchanged(page, 'the reveal open');

  await page.reload();
  await step(page, 'reveal');
  await unchanged(page, 'a reload');

  await page.getByTestId('intake').getByRole('button', { name: 'Back', exact: true }).tap();
  await step(page, 'easyOn');
  await unchanged(page, 'Back');
  await page.getByTestId('skip-rest').tap();
  await step(page, 'reveal');
  await navIdle(page);

  await page.goto('./#/');
  await expect(page.getByTestId('day-card-title')).toBeVisible();
  await page.getByTestId('tab-plan').tap();
  await expect(page.getByTestId('plan-five-day-split')).toContainText('Your plan');
  await unchanged(page, 'Today and a tab');
  await comeBack(page);

  await page.close();
  const again = await context.newPage();
  await again.goto('./');
  await expect(again.getByTestId('day-card-title')).toBeVisible();
  await unchanged(again, 'the app closed and opened');
  await comeBack(again);

  await again.getByTestId('reveal-cta').getByRole('button', { name: 'Use this plan', exact: true }).tap();
  await expect(again).toHaveURL(/#\/$/);
  await expect(again.getByTestId('day-card-title')).toBeVisible();
  const after = await dump(again);
  const [gym] = after.gyms as Array<{ equipment: string[] }>;
  expect(gym).toMatchObject({ unit: 'kg', type: 'hotel', place: 'hotel' });
  expect([...gym!.equipment].sort()).toEqual(['adjustable_bench', 'cable_station', 'dumbbells', 'treadmill']);
  expect(after.profile).toEqual([expect.objectContaining({ defaultUnit: 'kg', intake: expect.objectContaining({ place: 'hotel', days: 4, minutes: 45 }) })]);
  expect(after.plans).toHaveLength(1);
  expect(after.planState).toEqual([expect.objectContaining({ planId: (after.plans![0] as { id: string }).id })]);
  expect(await again.evaluate((k) => localStorage.getItem(k), DRAFT)).toBeNull();
});
