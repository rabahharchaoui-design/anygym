// PLAN SWAP1 (the owner, Dec 20): a swapped-in move gets the numbers the plan generator gives THAT move
// for this goal (SPEC 7.3), on every surface: the Quick curate deck (left swipes) and Replace in the
// workout (each card says its own reps and rest; the row takes them). A second swap is worked out from
// the slot, never inherited; back to the slot's own move restores its numbers; logged sets never change.
import { expect, test, type Page } from './fixtures';
import { PROFILE, card, dbAll, dbPut, pastIntake, pickTarget, usePlan } from './helpers/quick';
import { stillBox } from './helpers/touch';
import { exerciseView, loggedRows, watchErrors } from './workout-helpers';
import { EQUIPMENT_IDS } from '../src/db/types';

// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => test.skip(info.project.name !== 'iPhone 15', 'SWAP1 runs on the iPhone 15 project'));

const STRENGTH = { ...PROFILE, intake: { ...PROFILE.intake, goal: 'strength', goals: ['strength'], experience: '3y' } };

type Sess = { id: string; exerciseIds: string[]; endedAt?: number };
const session = async (page: Page) => (await dbAll<Sess>(page, 'sessions')).find((s) => s.endedAt === undefined)!;

const name = (page: Page) => card(page).getByTestId('deck-name');
const sets = (page: Page) => card(page).getByTestId('deck-sets');

/** One left (the Swap button flies the card as a swipe would), waiting until the new card is still. */
async function left(page: Page): Promise<string> {
  const before = (await name(page).textContent()) ?? '';
  await page.getByTestId('deck-swap').tap();
  await expect.poll(async () => (await name(page).textContent()) ?? '').not.toBe(before);
  await stillBox(card(page));
  return (await name(page).textContent()) ?? '';
}

async function leftUntil(page: Page, re: RegExp, max = 30): Promise<string> {
  let now = (await name(page).textContent()) ?? '';
  for (let i = 0; i < max && !re.test(now); i++) now = await left(page);
  expect(now).toMatch(re);
  return now;
}

/** Keeps cards until the top card's name matches. */
async function keepUntil(page: Page, re: RegExp) {
  for (let i = 0; i < 10 && !re.test((await name(page).textContent()) ?? ''); i++) {
    const before = (await name(page).textContent()) ?? '';
    await page.getByTestId('deck-keep').tap();
    await expect.poll(async () => (await name(page).textContent()) ?? '').not.toBe(before);
    await stillBox(card(page));
  }
  await expect(name(page)).toHaveText(re);
}

async function deck(page: Page, target: 'push' | 'pull', profile: Record<string, unknown>) {
  await pastIntake(page, [...EQUIPMENT_IDS]);
  await dbPut(page, { profile: [profile] });
  await page.reload();
  await page.getByTestId('build-card').tap();
  await page.getByTestId('min-60').tap();
  await expect(page.getByTestId('min-60')).toHaveAttribute('aria-pressed', 'true');
  await pickTarget(page, target);
  await stillBox(card(page));
}

test('curate deck, strength: a fly swapped in for a press is never 4 to 6; the press comes back with its own numbers', async ({ page }) => {
  // A press slot is deep (DECK1: same pattern, close patterns, then the same muscle's accessories, a fly
  // among the last), and the second pass goes round again: one still card per left.
  test.setTimeout(300_000);
  const errors = watchErrors(page);
  await deck(page, 'push', STRENGTH);
  await keepUntil(page, /bench press|chest press/i);
  const first = (await name(page).textContent()) ?? '';
  const firstSets = (await sets(page).textContent()) ?? '';
  // A press on a strength goal: the compound range.
  expect(firstSets).toContain('4 to 6');
  await leftUntil(page, /fly|flye/i, 80);
  // The generator's accessory range for strength (SPEC 7.3: accessories 8 to 10), one set fewer (3+ years).
  await expect(sets(page)).toContainText('3 sets × 8 to 10 reps');
  // DECK1 C: the second pass brings the first press back, with exactly the numbers it started with.
  await leftUntil(page, new RegExp(`^${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), 90);
  await expect(sets(page)).toHaveText(firstSets);
  expect(errors).toEqual([]);
});

test("curate deck: a pull-up's 5 to 8 never sticks to the next swap in that slot", async ({ page }) => {
  const errors = watchErrors(page);
  await deck(page, 'pull', PROFILE);
  // The vertical pull card.
  await keepUntil(page, /pulldown/i);
  await expect(sets(page)).not.toContainText('5 to 8');
  await leftUntil(page, /pull-?up|chin-?up/i);
  // A bodyweight pull-up is a reachable 5 to 8 (Quick's own rule for a card built with one).
  await expect(sets(page)).toContainText('5 to 8');
  // The next move that does not hang from the bar gets its own numbers, not the pull-up's.
  await leftUntil(page, /^(?!.*(pull-?up|chin-?up)).*$/i);
  await expect(sets(page)).not.toContainText('5 to 8');
  await expect(sets(page)).toContainText(/8 to 12|10 to 15/);
  expect(errors).toEqual([]);
});

test('Replace, strength: each card says its own reps; the row takes them; the logged set stays; a second swap and back to the plan', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  await dbPut(page, { profile: [STRENGTH] });
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  // One set already logged on the plan's squat (4 × 8 to 12 in the curated plan).
  await dbPut(page, { sets: [{ id: 'kept-1', sessionId: (await session(page)).id, exerciseId: 'barbell-back-squat', order: 0, kind: 'work', uncertain: false, reps: 10, load: { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] } }] });
  await page.reload();
  await expect(page.getByTestId('row-barbell-back-squat')).toContainText('8 to 12');
  await page.getByTestId('row-barbell-back-squat').tap();
  await expect(loggedRows(exerciseView(page, 'barbell-back-squat'))).toHaveCount(1);

  await page.getByRole('button', { name: 'More for Barbell Back Squat' }).tap();
  await page.getByTestId('replace-row').tap();
  const sheet = page.getByRole('dialog', { name: 'Replace Barbell Back Squat' });
  await expect(sheet.getByTestId('swap-sheet')).toBeVisible();
  // The deck's top card says its numbers before anything is picked.
  await expect(sheet.getByTestId('deck-sets')).toContainText(/^4 to 6 reps · \d+ s rest$/);
  await sheet.getByTestId('swap-all').tap();
  const smith = sheet.getByTestId('swap-choice-Smith_Machine_Squat');
  await expect(smith.getByTestId('choice-sets')).toContainText('4 to 6 reps');
  await smith.tap();

  const view = exerciseView(page, 'Smith_Machine_Squat');
  await expect(view).toBeVisible();
  // What is left of the slot (3 of its 4 sets), at the move's own strength range.
  await expect(view.getByTestId('set-target')).toContainText('of 3 · 4 to 6 reps');
  await page.getByRole('button', { name: 'Back to the list' }).tap();
  await expect(page.getByTestId('row-barbell-back-squat')).toContainText('1 set');
  await expect(page.getByTestId('row-Smith_Machine_Squat')).toContainText('3 sets × 4 to 6');
  // The logged set is exactly as it was.
  expect((await dbAll<{ id: string; exerciseId: string; reps: number }>(page, 'sets')).find((s) => s.id === 'kept-1')).toMatchObject({ exerciseId: 'barbell-back-squat', reps: 10 });

  // A second swap in the slot is the new move's own answer; "Back to the plan" shows the plan's numbers again.
  await page.getByTestId('swap-line-Smith_Machine_Squat').getByRole('button', { name: /^Change/ }).tap();
  const again = page.getByRole('dialog', { name: 'Replace Smith Machine Squat' });
  await expect(again.getByTestId('swap-sheet')).toBeVisible();
  if ((await again.getByTestId('swap-sheet').getAttribute('data-mode')) === 'deck') await again.getByTestId('swap-all').tap();
  await expect(again.getByTestId('swap-choice-front-squat').getByTestId('choice-sets')).toContainText('4 to 6 reps');
  await again.getByTestId('swap-restore').tap();
  await expect(page.getByTestId('row-barbell-back-squat')).toContainText('8 to 12');
  await expect(page.getByTestId('row-Smith_Machine_Squat')).toHaveCount(0);
  expect(errors).toEqual([]);
});
