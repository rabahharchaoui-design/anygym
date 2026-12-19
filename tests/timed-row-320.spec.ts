// Grok feel audit Dec 19 (MAJOR): on phones under 360 wide a timed exercise's current row kept a four
// column track from the removed Last time column, so the timer (ring, "45 s", "Tap to start") was
// squeezed into about 60 px and cut off, with an empty gap before the ✓. On the narrow phones (and
// every other), ready, running, stopped and at the largest text: the timer's words are whole and the
// ✓ follows it at the row's normal gap. A weight × reps row at the same width keeps its cells whole.
import { mkdirSync } from 'node:fs';
import { expect, test, type Locator, type Page } from './fixtures';
import { exerciseView, usePlan } from './workout-helpers';
import { largestTextExact } from './helpers/largeText';

const TIMED = 'static-quadricep-stretch';
const LIFT = 'barbell-back-squat';
const DIR = 'reports/monolith/timed-row';

/** Day 1 of the five day split (a 45 s quad stretch and the back squat), that exercise's view open. */
async function openView(page: Page, id: string) {
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await page.getByTestId(`row-${id}`).tap();
  const view = exerciseView(page, id);
  await expect(view).toBeVisible();
  return view;
}

/** The current row's cells: any words cut off, and the gap before the ✓ (the row gap is 8 px, plus the ✓ column's own slack: never more than 24 px). */
async function rowProblems(row: Locator): Promise<string[]> {
  return row.evaluate((r) => {
    const out: string[] = [];
    const cut = (el: Element | null, what: string) => {
      if (el instanceof HTMLElement && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) out.push(`${what} cut off (${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}: "${el.textContent}")`);
    };
    const hold = r.querySelector('[data-testid="hold-cell"]');
    for (const el of [hold, ...r.querySelectorAll('[data-testid="hold-cell"] span span, [data-testid="timer-clock"]'), r.querySelector('[data-testid="weight-cell"]'), r.querySelector('[data-testid="reps-cell"]')]) if (el) cut(el, el.getAttribute('data-testid') ?? 'timer words');
    // A timed row is number, timer, ✓: the ✓ follows the timer at the row's gap (a weight × reps row
    // keeps its ✓ at the right edge by design).
    const check = r.querySelector('[class*="checkWrap"] button')?.getBoundingClientRect();
    if (hold && check) {
      const end = hold.getBoundingClientRect().right;
      if (check.left - end > 24) out.push(`a ${Math.round(check.left - end)} px gap before the ✓`);
    }
    return out;
  });
}

const current = (view: Locator) => view.locator('[data-testid="set-todo"][data-state="current"]');

const shot = async (page: Page, name: string, project: string) => {
  if (process.env.SHOTS_EVIDENCE !== '1') return;
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: `${DIR}/${project.replace(/\s+/g, '-')}-${name}.png` });
};

test('a timed row: the timer whole and the ✓ beside it, ready, running, stopped, at the largest text @matrix', async ({ page }, info) => {
  const view = await openView(page, TIMED);
  const row = current(view);
  await expect(row.getByTestId('hold-cell')).toContainText('Tap to start');
  if (process.env.SHOTS_EVIDENCE === '1') {
    await page.waitForFunction(() => !document.documentElement.dataset.nav);
    await row.scrollIntoViewIfNeeded();
  }
  await shot(page, `timed-ready-${process.env.SHOT_TAG ?? 'now'}`, info.project.name);
  expect(await rowProblems(row), 'ready').toEqual([]);
  await row.getByTestId('hold-cell').tap();
  await expect(row.getByTestId('hold-cell')).toHaveAttribute('data-running', 'true');
  await expect(row.getByTestId('hold-cell')).toContainText('of ');
  expect(await rowProblems(row), 'running').toEqual([]);
  // At least a second held, so the stop keeps a time (a stop at 0 s is back to ready).
  await expect(row.getByTestId('timer-clock')).not.toHaveText('0 s');
  await row.getByTestId('hold-cell').tap();
  await expect(row.getByTestId('hold-cell')).toContainText('target ');
  expect(await rowProblems(row), 'stopped').toEqual([]);
  await largestTextExact(page);
  expect(await rowProblems(row), 'stopped, largest text').toEqual([]);
});

test('a timed row at the largest text before it starts @matrix', async ({ page }) => {
  const view = await openView(page, TIMED);
  await largestTextExact(page);
  expect(await rowProblems(current(view))).toEqual([]);
});

test('a weight × reps row at the same width keeps its cells whole @matrix', async ({ page }) => {
  const view = await openView(page, LIFT);
  expect(await rowProblems(current(view))).toEqual([]);
});
