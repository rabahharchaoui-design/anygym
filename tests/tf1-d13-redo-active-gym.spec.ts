import { test, expect, type Page } from './fixtures';
import { dbAll, dbPut, navIdle, usePlan } from './workout-helpers';

// The owner's decision 13 (Dec 20): redoing the questions, or changing focus, rebuilds from the gym
// active now (its equipment, its place), not the gym saved with the older answers. Nothing chosen
// changes until the person confirms; a no-equipment gym never becomes "outdoors" (review Dec 21).
const US = { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' };
const FULL_ANSWERS = {
  goal: 'muscle', goals: ['muscle'], units: US, focusPicks: ['balance'], experience: '3y', days: 5, minutes: 75,
  place: 'full', equipmentFor: 'full', style: 'mix', cardio: 'little',
};
const step = (page: Page, name: string) => expect(page.getByTestId('intake')).toHaveAttribute('data-step', name);
const redoDraft = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('anygym.intakeRedoDraft') || '{}') as { answers?: Record<string, unknown>; gymId?: string });

type Gym = Record<string, unknown> & { id: string };
/** The answers were saved at the full first gym, then the person switched to a second gym made from `patch`. */
async function switchTo(page: Page, patch: Record<string, unknown>): Promise<{ old: Gym; now: Gym }> {
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const [old] = await dbAll<Gym>(page, 'gyms');
  const now = { ...old!, id: 'second-gym', name: 'Second', createdAt: (old!.createdAt as number) + 1, isActive: true, equipmentCheckedAt: 1, ...patch };
  await dbPut(page, { gyms: [{ ...old!, isActive: false }, now], profile: [{ id: 'me', createdAt: 1, defaultUnit: 'lb', intake: FULL_ANSWERS, intakeDoneAt: 1 }] });
  // Written past the app: a reload reads it as the app would after the switch.
  await page.reload();
  await expect(page.getByTestId('tab-plan')).toBeVisible();
  return { old: old!, now: now as Gym };
}

test('Focus areas at a home gym with bands rebuilds from that gym; the plan in use stays until Use this plan', async ({ page }) => {
  await usePlan(page);
  const before = (await dbAll(page, 'planState'))[0];
  const { now } = await switchTo(page, { type: 'home', place: 'home', equipment: ['resistance_bands'], dumbbellRange: null });
  await page.goto('./#/settings');
  await page.getByTestId('redo-focus').tap();
  await step(page, 'focus');
  await page.getByTestId('intake-cta').getByRole('button', { name: 'Continue', exact: true }).tap();
  await step(page, 'reveal');
  await navIdle(page);
  // The full gym's plans are not offered at a gym with bands only.
  await expect(page.getByTestId('reveal-plan-name')).not.toHaveText('Classic 5 Day Split');
  await expect(page.getByTestId('reveal-plan-five-day-split')).toHaveCount(0);
  expect((await redoDraft(page)).answers).toMatchObject({ place: 'home', equipment: ['resistance_bands'] });
  // Shown, not confirmed: the plan in use and the gym are as they were.
  expect((await dbAll(page, 'planState'))[0]).toEqual(before);
  expect((await dbAll<Gym>(page, 'gyms')).find((g) => g.id === now.id)).toEqual(now);
  await page.getByTestId('reveal-cta').getByRole('button', { name: 'Use this plan', exact: true }).tap();
  await expect(page).toHaveURL(/#\/$/);
  expect((await dbAll<{ planId: string }>(page, 'planState'))[0]!.planId).not.toBe('five-day-split');
  expect((await dbAll<Gym>(page, 'gyms')).find((g) => g.id === now.id)).toEqual(now);
});

test('a whole redo kept from the old gym resumes with the active gym equipment on screen', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('tab-plan')).toBeVisible();
  const { old } = await switchTo(page, { type: 'home', place: 'home', equipment: ['resistance_bands'], dumbbellRange: null });
  await page.evaluate((gymId) => localStorage.setItem('anygym.intakeRedoDraft', JSON.stringify({
    step: 'equipment', gymId, answers: { ...{ goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in' } }, place: 'full', equipmentFor: 'full', equipment: ['barbell_rack'], dumbbellRange: { min: 5, max: 50, step: 5 } },
  })), old.id);
  await page.goto('./#/welcome?redo=1');
  await step(page, 'equipment');
  await expect(page.getByTestId('equip-resistance_bands')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-testid="equip-barbell_rack"][aria-pressed="true"]')).toHaveCount(0);
  await expect.poll(async () => (await redoDraft(page)).gymId).toBe('second-gym');
  expect((await redoDraft(page)).answers).toMatchObject({ goal: 'muscle', place: 'home', equipment: ['resistance_bands'] });
  expect((await redoDraft(page)).answers?.dumbbellRange).toBeUndefined();
});

test('a No equipment gym is not called outdoors: the redo leaves the place unanswered and the gym as it is', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('tab-plan')).toBeVisible();
  const { now } = await switchTo(page, { type: 'none', equipment: [], dumbbellRange: null });
  await page.goto('./#/welcome?redo=1');
  await step(page, 'goal');
  await expect.poll(async () => (await redoDraft(page)).gymId).toBe('second-gym');
  const answers = (await redoDraft(page)).answers!;
  expect(answers.place).toBeUndefined();
  expect(answers.equipment).toEqual([]);
  expect((await dbAll<Gym>(page, 'gyms')).find((g) => g.id === now.id)).toEqual(now);
});

// Round 2 (tester, Dec 24): the SAME gym edited after a redo draft was kept. Its later kit wins; a draft
// left on the reveal never writes its old kit over the edit.
test('a redo draft kept at the same gym takes the gym kit edited since, and the reveal never writes the old kit back', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('tab-plan')).toBeVisible();
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const [gym] = await dbAll<Gym>(page, 'gyms');
  const homeAnswers = { ...FULL_ANSWERS, place: 'home', equipmentFor: 'home', equipment: ['dumbbells'], dumbbellRange: { min: 5, max: 50, step: 5 } };
  await dbPut(page, { gyms: [{ ...gym!, type: 'home', place: 'home', equipment: ['dumbbells'], dumbbellRange: { min: 5, max: 50, step: 5 } }], profile: [{ id: 'me', createdAt: 1, defaultUnit: 'lb', intake: homeAnswers, intakeDoneAt: 1 }] });
  await page.reload();
  await expect(page.getByTestId('tab-plan')).toBeVisible();
  // 1. Open the redo: a draft is kept at this gym. Leave.
  await page.goto('./#/welcome?redo=1');
  await step(page, 'goal');
  await expect.poll(async () => (await redoDraft(page)).gymId).toBe(gym!.id);
  await page.goto('./#/settings');
  // 2. The gym is edited: bands and a pull up bar, no dumbbells.
  const edited = { ...gym!, type: 'home', place: 'home', equipment: ['resistance_bands', 'pull_up_bar'], dumbbellRange: null };
  await dbPut(page, { gyms: [edited] });
  // The draft was left on the equipment step.
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('anygym.intakeRedoDraft')!);
    localStorage.setItem('anygym.intakeRedoDraft', JSON.stringify({ ...d, step: 'equipment' }));
  });
  await page.reload();
  await expect(page.getByTestId('tab-plan')).toBeVisible();
  // 3. Reopen: the equipment step shows the gym as it is now.
  await page.goto('./#/welcome?redo=1');
  await step(page, 'equipment');
  await expect(page.getByTestId('equip-resistance_bands')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('equip-pull_up_bar')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('equip-dumbbells')).toHaveAttribute('aria-pressed', 'false');
  // 4. Back to dumbbells only; a redo kept on the reveal with dumbbells and a rack picked; then the same edit.
  await page.goto('./#/settings');
  await dbPut(page, { gyms: [{ ...edited, equipment: ['dumbbells'], dumbbellRange: { min: 5, max: 50, step: 5 } }] });
  // An older draft on the first step (the kept one also lives in IndexedDB, so it is replaced, not removed).
  await page.evaluate((a) => localStorage.setItem('anygym.intakeRedoDraft', JSON.stringify({ step: 'goal', answers: a })), homeAnswers);
  await page.reload();
  await expect(page.getByTestId('tab-plan')).toBeVisible();
  await page.goto('./#/welcome?redo=1');
  await step(page, 'goal');
  await expect.poll(async () => (await redoDraft(page)).answers?.equipment).toEqual(['dumbbells']);
  await page.goto('./#/settings');
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('anygym.intakeRedoDraft')!);
    localStorage.setItem('anygym.intakeRedoDraft', JSON.stringify({ ...d, step: 'reveal', answers: { ...d.answers, equipment: ['dumbbells', 'barbell_rack'] } }));
  });
  await dbPut(page, { gyms: [edited] });
  await page.reload();
  await expect(page.getByTestId('tab-plan')).toBeVisible();
  await page.goto('./#/welcome?redo=1');
  await step(page, 'reveal');
  await navIdle(page);
  await expect.poll(async () => (await redoDraft(page)).answers?.equipment).toEqual(['resistance_bands', 'pull_up_bar']);
  // The reveal saved the answers as it opened: the gym is still the edited one.
  expect((await dbAll<Gym>(page, 'gyms')).find((g) => g.id === gym!.id)).toEqual(edited);
});
