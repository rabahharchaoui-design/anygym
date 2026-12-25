// Issue 19: with Knees on Go easy on, Up next and Replace never offer a loaded squat or a lunge.
import { expect, test, type Page } from './fixtures';
import { checkLayout, simulateSafeAreas } from './helpers/layout';
import { dbAll, dbPut, exerciseView, watchErrors } from './workout-helpers';

const OUT = /squat|lunge|step.?up/i;
const SESSION = 'knees-session';

/** A person who goes easy on their knees, in the middle of a quick workout of these moves (`done`: with a logged set each). */
async function workout(page: Page, ids: string[], done: boolean) {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  const now = Date.now();
  const load = { kind: 'barbell', barId: 'olympic-45', perSide: [], unit: 'lb', total: 45 };
  await dbPut(page, {
    profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: { goal: 'muscle', experience: '1_2y', easyOn: ['knees'] } }],
    sessions: [{ id: SESSION, gymId: gym.id, startedAt: now, imported: false, exerciseIds: ids }],
    ...(done ? { sets: ids.flatMap((exerciseId, i) => [0, 1, 2].map((n) => ({ id: `s${i}${n}`, sessionId: SESSION, exerciseId, order: i * 3 + n, load, reps: 8, kind: 'work', uncertain: false, completedAt: now }))) } : {}),
  });
  // The app reads its data again: these rows were written behind its back.
  await page.reload();
}

test.beforeEach(async ({ page }) => simulateSafeAreas(page));

test('Up next: a leg press or a hinge, never a squat or a lunge @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await workout(page, ['Barbell_Bench_Press_-_Medium_Grip'], true);
  await page.goto(`./#/workout/${SESSION}`);
  const card = page.getByTestId('up-next');
  await expect(card).toBeVisible();
  await expect(card).toContainText(/\w{4}/);
  expect(await card.innerText()).not.toMatch(OUT);
  expect(errors).toEqual([]);
});

test('Replace on a lunge row: the leg press, with the reason said @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await workout(page, ['Dumbbell_Lunges'], false);
  await page.goto(`./#/workout/${SESSION}/Dumbbell_Lunges`);
  await expect(exerciseView(page, 'Dumbbell_Lunges')).toBeVisible();
  await page.getByRole('button', { name: /^More for .*Lunge/ }).tap();
  await page.getByTestId('replace-row').tap();
  const sheet = page.getByRole('dialog', { name: /^Replace / });
  const deck = sheet.getByTestId('swap-sheet');
  await expect(deck).toBeVisible();
  await expect(sheet.getByTestId('swap-deck')).toContainText('A leg press for the front of your thighs, with your back supported');
  await sheet.getByTestId('swap-all').tap();
  const list = sheet.getByTestId('swap-list');
  await expect(list.getByTestId('swap-choice-leg-press')).toContainText('Going easy on your knees');
  for (const name of await list.getByRole('button').allInnerTexts()) if (!/^Bodyweight Squat/i.test(name)) expect(name).not.toMatch(OUT);
  await checkLayout(page);
  expect(errors).toEqual([]);
});
