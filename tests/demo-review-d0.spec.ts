import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';

// PLAN D0: G's Nov 19 hand review hides 39 catalog demos (8 wrong demo, 31 fix cues). Each one, opened
// in a workout's exercise screen, shows the honest empty state: no photo anywhere, the equipment tile,
// "Demo coming soon" in its exercise info (PLAN M17, board 03; the honest empty state when nothing at
// all is sure), and its text cues when the catalog has them. An approved one shows its photos.

const review = JSON.parse(readFileSync('data/reviews/demo-review-2026-11-19.json', 'utf8')) as { decisions: Record<string, { verdict: string }> };
const catalog = JSON.parse(readFileSync('data/catalog.json', 'utf8')) as { exercises: { id: string; name: string }[] };
const cueFile = JSON.parse(readFileSync('data/exercise-cues.json', 'utf8')) as { exercises: Record<string, { cues: { text: string }[] }> };
const NAME = new Map(catalog.exercises.map((e) => [e.id, e.name]));
// PLAN D1: G hid 39; the ones whose pictures were replaced and approved (src/data/demoCredits.json)
// show again, so the shipped list is what stays hidden (35 after batches 1 and 2).
const replaced = new Set(Object.keys((JSON.parse(readFileSync('src/data/demoCredits.json', 'utf8')) as { credits: object }).credits));
const HIDDEN = Object.keys(review.decisions).filter((id) => review.decisions[id]!.verdict !== 'approved' && !replaced.has(id));

/** An open workout holding the given exercises, written straight to the database once the app made its gym. */
async function seedWorkout(page: Page, ids: string[]): Promise<string> {
  await page.goto('./');
  await expect(page.getByRole('button', { name: /Quick workout/ })).toBeVisible();
  return page.evaluate(
    (exerciseIds) =>
      new Promise<string>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const read = db.transaction('gyms', 'readonly').objectStore('gyms').getAll();
          read.onsuccess = () => {
            const gym = (read.result as { id: string; isActive: boolean }[]).find((g) => g.isActive)!;
            const id = 'd0-review';
            const tx = db.transaction('sessions', 'readwrite');
            tx.objectStore('sessions').put({ id, gymId: gym.id, startedAt: Date.now(), imported: false, exerciseIds });
            tx.oncomplete = () => {
              db.close();
              resolve(id);
            };
            tx.onerror = () => reject(tx.error);
          };
        };
      }),
    ids,
  );
}

test('every demo G hid shows the honest empty state with its cues in the exercise screen', async ({ page }) => {
  test.skip(test.info().project.name !== 'iPhone 15', 'one phone: the hidden exercises are the point, not the layout');
  test.setTimeout(240_000);
  expect(HIDDEN.length).toBe(35);
  expect([...HIDDEN].sort()).toEqual((JSON.parse(readFileSync('src/data/demoHidden.json', 'utf8')) as { hidden: string[] }).hidden);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const sid = await seedWorkout(page, HIDDEN);
  for (const id of HIDDEN) {
    const name = NAME.get(id)!;
    await page.goto(`./#/workout/${sid}/${encodeURIComponent(id)}`);
    const view = page.getByTestId(`exercise-${id}`);
    await expect(view, id).toBeVisible();
    // No photo of it anywhere on the screen, no hero: the compact header with the equipment tile.
    await expect(view.getByTestId('ex-hero'), id).toHaveCount(0);
    await expect(page.locator('img[alt$="start position"], img[alt$="end position"]'), id).toHaveCount(0);
    // A move with no known loading asks how it is loaded first: closed, the exercise screen stays.
    const ask = page.getByRole('dialog', { name: 'How do you load this?' });
    if (await ask.isVisible()) {
      await ask.getByRole('button', { name: 'Close', exact: true }).tap();
      await expect(ask).toHaveCount(0);
    }
    // Exercise info: "Demo coming soon" in place of the photos (or the honest empty state when nothing
    // is sure), and the catalog's own cues when it has them.
    await view.getByTestId('ex-head').getByRole('button', { name: `How to do ${name}` }).tap();
    const sheet = page.getByTestId('exercise-info');
    await expect(sheet, id).toBeVisible();
    if (await sheet.getByTestId('demo-soon').count()) await expect(sheet.getByTestId('demo-soon'), id).toContainText('Demo coming soon');
    else await expect(sheet, id).toContainText("We only show form we're sure of.");
    await expect(sheet.locator('img'), id).toHaveCount(0);
    const cues = (cueFile.exercises[id]?.cues ?? []).map((c) => c.text);
    if (cues.length) for (const cue of cues) await expect(sheet.getByTestId('info-cues'), id).toContainText(cue);
    else await expect(sheet.getByTestId('info-cues'), id).toHaveCount(0);
    await sheet.getByRole('button', { name: 'Back to workout' }).tap();
    await expect(sheet, id).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('an approved demo shows its photos, a hidden one in the same workout does not', async ({ page }) => {
  test.skip(test.info().project.name !== 'iPhone 15', 'one phone');
  const sid = await seedWorkout(page, ['Barbell_Squat', 'Barbell_Deadlift', 'Russian_Twist']);
  await page.goto(`./#/workout/${sid}/Barbell_Squat`);
  const squat = page.getByTestId('exercise-Barbell_Squat');
  // PLAN M17: the photos are in exercise info (board 03), one tap from the name.
  await squat.getByRole('button', { name: /^How to do / }).tap();
  const info = page.getByTestId('exercise-info');
  await expect(info.locator('img[alt$="start position"]')).toHaveJSProperty('complete', true);
  for (const id of ['Barbell_Deadlift', 'Russian_Twist']) {
    await page.goto(`./#/workout/${sid}/${id}`);
    await expect(page.getByTestId(`exercise-${id}`).getByTestId('ex-head')).toBeVisible();
    await expect(page.locator('img[alt$="start position"]')).toHaveCount(0);
  }
});

test('plans are unaffected: a plan row whose demo G hid stays in the workout with the empty state and its cues', async ({ page }) => {
  test.skip(test.info().project.name !== 'iPhone 15', 'one phone');
  // The 8 plan rows that map exactly to a hidden catalog demo; each keeps its match, muscles and cues.
  // PLAN D1: a row whose catalog demo got approved replacement pictures shows them now; the rest stay hidden.
  const rows = ([['deadlift', 'Barbell_Deadlift'], ['romanian-deadlift', 'Romanian_Deadlift'], ['dumbbell-bench-press', 'Dumbbell_Bench_Press'], ['dead-bug', 'Dead_Bug']] as Array<[string, string]>).filter(([, c]) => HIDDEN.includes(c));
  expect(rows.length).toBeGreaterThanOrEqual(2);
  const sid = await seedWorkout(page, rows.map(([p]) => p));
  await page.goto(`./#/workout/${sid}`);
  for (const [planId] of rows) await expect(page.getByTestId(`row-${planId}`)).toBeVisible();
  for (const [planId, catalogId] of rows) {
    await page.goto(`./#/workout/${sid}/${planId}`);
    const view = page.getByTestId(`exercise-${planId}`);
    await expect(view).toBeVisible();
    await expect(view.getByTestId('ex-hero')).toHaveCount(0);
    await expect(page.locator('img[alt$="start position"]')).toHaveCount(0);
    // Exercise info keeps the catalog's cues (a sure match), and the muscles.
    await view.getByRole('button', { name: /^How to do / }).tap();
    const info = page.getByTestId('exercise-info');
    const tips = info.getByTestId('info-cues');
    for (const cue of cueFile.exercises[catalogId]!.cues.map((c) => c.text)) await expect(tips).toContainText(cue);
    await expect(info.getByTestId('info-muscles')).toBeVisible();
    await expect(info.getByTestId('muscle-card')).toBeAttached();
  }
});
