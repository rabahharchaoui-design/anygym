// A redo of the questions (Settings) loads the saved answers, the gym in use and the draft it kept. When one
// of those reads fails the questions stay closed and say so with Try again: never an empty set of questions,
// and nothing is written, the kept draft least of all.
import { expect, test, type Page } from './fixtures';
import { addReadFault, failReads, readsFailed } from './helpers/readFault';
import { dbAll, dbPut, shotOn } from './workout-helpers';

const DRAFT = 'anygym.intakeRedoDraft';
const ANSWERS = {
  goal: 'strength', goals: ['strength'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, focusPicks: ['balance'],
  experience: '3y', days: 4, minutes: 60, place: 'full', equipmentFor: 'full', style: 'mix', cardio: 'little',
};
const intake = (page: Page) => page.getByTestId('intake');
const readError = (page: Page) => page.getByTestId('load-error');
const retry = (page: Page) => readError(page).getByRole('button', { name: 'Try again' }).tap();
const draftHere = (page: Page) => page.evaluate((k) => localStorage.getItem(k), DRAFT);
const stored = async (page: Page) => ({
  kv: (await dbAll(page, 'kv')).filter((r) => r.key === DRAFT), profile: await dbAll(page, 'profile'), gyms: await dbAll(page, 'gyms'), plans: await dbAll(page, 'plans'), planState: await dbAll(page, 'planState'),
});

/** Answered before, with a redo left holding `goal`, on its experience question; then Settings, all reads fine. */
async function atSettings(page: Page, goal = 'muscle', where: 'both' | 'kv' = 'both') {
  await addReadFault(page);
  await page.goto('./');
  await expect(page.getByTestId('tab-plan')).toBeVisible();
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const draft = JSON.stringify({ step: 'experience', answers: { ...ANSWERS, goal, goals: [goal] } });
  await dbPut(page, { profile: [{ id: 'me', createdAt: 1, defaultUnit: 'lb', intake: ANSWERS, intakeDoneAt: 1 }], kv: [{ key: DRAFT, value: draft, at: 1 }] });
  if (where === 'both') await page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [DRAFT, draft]);
  await page.goto('./#/settings');
  await page.reload();
  await expect(page.getByTestId('redo-intake')).toBeVisible();
  return draft;
}

for (const store of ['profile', 'gyms']) {
  test(`a failed ${store} read keeps the redo closed, writes nothing, and Try again opens the kept draft${store === 'profile' ? ' @matrix' : ''}`, async ({ page }) => {
    const draft = await atSettings(page);
    const before = await stored(page);
    await failReads(page, [store]);
    await page.getByTestId('redo-intake').tap();
    await expect.poll(() => readsFailed(page)).toBeGreaterThan(0);
    await expect(readError(page)).toContainText('Could not read your saved answers');
    await expect(intake(page)).toHaveCount(0);
    if (store === 'profile') await shotOn(page, 'redo-read-error', 'read-failed', ['iPhone SE', 'iPhone 15']);
    // A Try again that fails too still says so.
    const failed = await readsFailed(page);
    await retry(page);
    await expect.poll(() => readsFailed(page)).toBeGreaterThan(failed);
    await expect(readError(page)).toBeVisible();
    await expect(intake(page)).toHaveCount(0);
    expect(await draftHere(page)).toBe(draft);
    // The fault goes first: it would break the test's own look too.
    await failReads(page, []);
    expect(await stored(page)).toEqual(before);
    await retry(page);
    await expect(intake(page)).toHaveAttribute('data-step', 'experience');
    await expect(readError(page)).toHaveCount(0);
    await expect.poll(async () => JSON.parse((await draftHere(page))!).gymId).toBeTruthy();
    expect(JSON.parse((await draftHere(page))!).answers).toMatchObject({ goal: 'muscle', days: 4 });
  });
}

test('the read error is a heading with the focus on it, and each Try again that fails is said again', async ({ page }) => {
  await atSettings(page);
  await failReads(page, ['profile']);
  await page.getByTestId('redo-intake').tap();
  const heading = page.getByRole('heading', { level: 1, name: 'Could not read your saved answers', exact: true });
  await expect(heading).toBeVisible();
  await expect(heading).toBeFocused();
  // Said once: by the focus. No live region holds the words too.
  await expect(page.locator('[role="alert"], [role="status"], [aria-live]').filter({ hasText: 'Could not read your saved answers' })).toHaveCount(0);
  // What a screen reader hears: text newly put into a live region that was already on the page.
  await page.evaluate(() => {
    const w = window as unknown as { __said: string[] };
    w.__said = [];
    new MutationObserver((all) => {
      for (const m of all) for (const n of m.addedNodes) if (n.textContent && (m.target as Element).closest?.('[role="status"], [aria-live="polite"]')) w.__said.push(n.textContent);
    }).observe(document.body, { childList: true, subtree: true });
  });
  const said = () => page.evaluate(() => (window as unknown as { __said: string[] }).__said);
  for (const times of [1, 2]) {
    await retry(page);
    await expect.poll(said).toEqual(Array<string>(times).fill('Could not read your saved answers'));
    // The page itself stays as it was: one heading, one Try again.
    await expect(heading).toHaveCount(1);
    await expect(readError(page)).toBeVisible();
  }
});

test('a draft only the database has is not lost when its read fails', async ({ page }) => {
  await atSettings(page, 'muscle', 'kv');
  const before = await stored(page);
  await failReads(page, ['kv']);
  await page.getByTestId('redo-intake').tap();
  await expect(readError(page)).toContainText('Could not read your saved answers');
  expect(await draftHere(page)).toBeNull();
  await failReads(page, []);
  expect(await stored(page)).toEqual(before);
  await retry(page);
  await expect(intake(page)).toHaveAttribute('data-step', 'experience');
});

test('Focus areas stays closed too, and Back goes to You', async ({ page }) => {
  const draft = await atSettings(page);
  await failReads(page, ['profile']);
  await page.getByTestId('redo-focus').tap();
  await expect(readError(page)).toBeVisible();
  await page.getByRole('button', { name: 'Back to You' }).tap();
  await expect(page).toHaveURL(/#\/settings$/);
  await expect(page.getByTestId('redo-focus')).toBeVisible();
  expect(await draftHere(page)).toBe(draft);
});

test.describe('a new phone', () => {
  test.use({ intake: 'fresh' });
  test('a first intake never shows the error: its questions open as before when reads fail', async ({ page }) => {
    await addReadFault(page);
    await page.goto('./#/plans');
    await expect(page.getByTestId('tab-plan')).toBeVisible();
    await failReads(page, ['kv', 'profile', 'gyms']);
    await page.evaluate(() => void (location.hash = '#/welcome'));
    await expect(intake(page)).toHaveAttribute('data-step', 'goal');
    await expect(page.getByTestId('welcome-restore')).toBeVisible();
    await expect(readError(page)).toHaveCount(0);
  });
});
