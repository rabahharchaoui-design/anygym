// Grok feel audit Dec 18 (MAJOR): the exercise view's top line ("Exercise 1 of 6", the How to chip, the
// rest clock, the ⋯) at the 320 floor with the largest text wrapped its label to about 87 px in a 48 px
// row, and the exercise name under it covered the words. On every phone, at 100% and 130% text, with
// and without the rest clock, one and two digit counts: the label lies inside its row, the name never
// overlaps it, its words are never clipped, and the clock stays at the top right.
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { dbAll, dbPut, exerciseView } from './workout-helpers';
import { largestTextExact } from './helpers/largeText';

const BODY = 'bird-dog';
const OTHERS = ['barbell-back-squat', 'barbell-bent-over-row', 'barbell-bicep-curl', 'barbell-incline-bench-press', 'barbell-straight-leg-romanian-deadlift', 'bent-over-barbell-row', 'bicep-curl', 'bulgarian-split-squat', 'angled-machine-leg-press', 'band-internal-shoulder-rotation-0-degrees', 'band-internal-shoulder-rotation-90-degrees'];
const DIR = 'reports/monolith/ht1';

/** A workout of `of` exercises with the bodyweight one at position `n`; its exercise view open. */
async function openAt(page: Page, n: number, of: number) {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  const ids = OTHERS.slice(0, of - 1);
  ids.splice(n - 1, 0, BODY);
  const id = `head-row-${n}-${of}`;
  await dbPut(page, { sessions: [{ id, gymId: gym.id, startedAt: Date.now(), imported: false, exerciseIds: ids }] });
  await page.goto(`./#/workout/${id}/${BODY}`);
  const view = exerciseView(page, BODY);
  await expect(view).toBeVisible();
  await expect(view.getByTestId('ex-position')).toHaveText(`Exercise ${n} of ${of}`);
  return view;
}

/** The top line's geometry problems, if any. */
async function rowProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const label = document.querySelector<HTMLElement>('[data-testid="ex-position"]')!;
    const row = label.parentElement!;
    const name = document.querySelector<HTMLElement>('[data-testid="ex-info-open"]')!.closest('h2')!;
    const l = label.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    const n = name.getBoundingClientRect();
    const out: string[] = [];
    if (l.top < r.top - 0.5 || l.bottom > r.bottom + 0.5 || l.left < r.left - 0.5 || l.right > r.right + 0.5) out.push(`label ${Math.round(l.top)}..${Math.round(l.bottom)} outside its row ${Math.round(r.top)}..${Math.round(r.bottom)}`);
    if (n.top < l.bottom - 0.5) out.push(`the name (top ${Math.round(n.top)}) overlaps the label (bottom ${Math.round(l.bottom)})`);
    if (label.scrollHeight > label.clientHeight + 1 || label.scrollWidth > label.clientWidth + 1) out.push(`label words clipped (${label.scrollWidth}x${label.scrollHeight} in ${label.clientWidth}x${label.clientHeight})`);
    const clock = document.querySelector<HTMLElement>('[data-testid="rest-clock-top"]');
    if (clock) {
      const c = clock.getBoundingClientRect();
      if (c.top > r.top + (r.height - c.height) / 2 + 24) out.push(`the rest clock (top ${Math.round(c.top)}) is not on the top line`);
      if (c.left < innerWidth / 2) out.push(`the rest clock (left ${Math.round(c.left)}) is not at the right`);
    }
    return out;
  });
}

const shot = async (page: Page, name: string, project: string) => {
  if (process.env.SHOTS_EVIDENCE !== '1') return;
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: `${DIR}/${project.replace(/\s+/g, '-')}-${name}.png` });
};

for (const [n, of] of [
  [1, 6],
  [10, 12],
] as const) {
  test(`the top line holds "Exercise ${n} of ${of}" with and without the rest clock, at 100% and the largest text @matrix`, async ({ page }, info) => {
    const view = await openAt(page, n, of);
    expect(await rowProblems(page), '100%, no rest').toEqual([]);
    await page.getByTestId('log-set').tap();
    await expect(view.getByTestId('rest-clock-top')).toBeVisible();
    expect(await rowProblems(page), '100%, rest showing').toEqual([]);
    await largestTextExact(page);
    expect(await rowProblems(page), '130%, rest showing').toEqual([]);
    // Screen readers keep the full words whatever the screen shows.
    await expect(view.getByTestId('ex-position')).toHaveText(`Exercise ${n} of ${of}`);
    if (n === 1) await shot(page, 'head-row-130-rest', info.project.name);
  });
}

test('the top line at the largest text before any set (no rest clock) @matrix', async ({ page }) => {
  await openAt(page, 10, 12);
  await largestTextExact(page);
  expect(await rowProblems(page)).toEqual([]);
});
