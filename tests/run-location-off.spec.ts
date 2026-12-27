// First-time user review, Dec 26 (items 1 and 2): location off, the start screen says "You can still
// start", and the run then stood at 0:00 for as long as it lasted and blamed the phone. A run with
// location off is timed: the clock runs from GO, only the time is shown and kept, in plain words.
import { expect, test, type Page } from './fixtures';
import { holdFor, live, locationOff, openRun, pocketSeen, T0, wake } from './helpers/run';
import { checkLayout, simulateSafeAreas } from './helpers/layout';
import { waitOutCloseGuard } from './helpers/touch';
import { dbPut } from './workout-helpers';
import { largestTextExact } from './helpers/largeText';

/** The Run screen with location off. */
async function openTimed(page: Page) {
  await simulateSafeAreas(page);
  await locationOff(page);
  await pocketSeen(page);
  await page.clock.install({ time: T0 });
  await page.goto('./#/run');
}

/** A run with location off, `sec` in and still going. */
async function timedRun(page: Page, sec: number) {
  await openTimed(page);
  await page.getByTestId('run-start').tap();
  await expect(live(page)).toBeVisible({ timeout: 8000 });
  await page.clock.runFor(sec * 1000);
  await wake(page);
}

/**
 * The summary's words against its docked buttons, as drawn: every line of text cut by the room it
 * scrolls in, `over` the lines that reach the buttons, `covered` the buttons something else lies on.
 */
const wordsAndButtons = (page: Page) =>
  page.getByTestId('run-summary').evaluate((root) => {
    const area = root.querySelector('[data-testid="summary-plain"]')!.parentElement!;
    const buttons = [...root.querySelectorAll<HTMLElement>('[data-testid="summary-keep"], [data-testid="summary-discard"]')];
    const row = buttons[0]!.parentElement!.getBoundingClientRect();
    const room = getComputedStyle(area).overflowY === 'visible' ? Infinity : area.getBoundingClientRect().bottom;
    const over: string[] = [];
    const walk = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.top < room && Math.min(r.bottom, room) > row.top + 0.5) over.push(`${n.textContent!.slice(0, 30)} to ${Math.round(r.bottom)} of ${Math.round(row.top)}`);
    }
    const covered = buttons.flatMap((b) => {
      const r = b.getBoundingClientRect();
      if (r.bottom > innerHeight || r.top < 0) return [`${b.textContent} is off screen`];
      return [0.05, 0.5, 0.95].flatMap((x) => [0.1, 0.5, 0.9].map((y) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y))).every((hit) => hit && b.contains(hit)) ? [] : [`${b.textContent} is covered`];
    });
    return { over, covered };
  });

/** At both text sizes, from the top and scrolled to the end: words and buttons never meet, and the end can be read. */
async function neverMeet(page: Page) {
  const area = page.getByTestId('summary-plain').locator('..');
  for (const size of ['normal', 'largest']) {
    if (size === 'largest') await largestTextExact(page);
    for (const end of [false, true]) {
      await area.evaluate((el, toEnd) => el.scrollTo(0, toEnd ? el.scrollHeight : 0), end);
      expect(await wordsAndButtons(page), `${size} text, ${end ? 'the end' : 'the top'}`).toEqual({ over: [], covered: [] });
      if (end) await expect(area.locator('p, li').last(), `${size} text: the last line can be read`).toBeInViewport({ ratio: 0.99 });
      else await expect(page.getByTestId('summary-plain')).toBeInViewport({ ratio: 1 });
    }
  }
}

test('location off: the steps never run into Done and Discard, at any text size @matrix', async ({ page }) => {
  await timedRun(page, 6);
  await holdFor(page, page.getByTestId('live-end'), 1250);
  await expect(page.getByTestId('run-summary')).toHaveAttribute('data-verdict', 'time-only');
  await neverMeet(page);
});

test('location off on a full height iPhone 15 (from the Home Screen): the same', async ({ page }) => {
  test.skip(test.info().project.name !== 'iPhone 15', 'one phone, its Home Screen size');
  await page.setViewportSize({ width: 393, height: 852 });
  await timedRun(page, 6);
  await holdFor(page, page.getByTestId('live-end'), 1250);
  await expect(page.getByTestId('run-summary')).toHaveAttribute('data-verdict', 'time-only');
  await neverMeet(page);
});

test('the summaries with nothing measured keep clear of their buttons too @matrix', async ({ page, context }) => {
  await openRun(page, context);
  await context.clearPermissions();
  await page.evaluate(() => {
    // Location is on and no position ever comes.
    Object.defineProperty(Navigator.prototype, 'geolocation', { configurable: true, get: () => ({ watchPosition: () => 1, clearWatch: () => undefined, getCurrentPosition: () => undefined }) });
  });
  await page.getByTestId('run-start').tap();
  await expect(live(page)).toBeVisible({ timeout: 8000 });
  await holdFor(page, page.getByTestId('live-end'), 1250);
  await expect(page.getByTestId('run-summary')).toHaveAttribute('data-verdict', /no-gps|too-short/);
  await neverMeet(page);
});

test('location off, no goal: the live screen says only the time is kept, on one line @matrix', async ({ page }) => {
  await timedRun(page, 6);
  const note = page.getByTestId('live-note');
  await expect(note).toHaveText('Location is off · only your time is kept');
  expect(await note.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length;
  }), 'on one line').toBe(1);
});

test('location off: mi and /mi stand beside their dashes, not on a line of their own @matrix', async ({ page }) => {
  // The Home Screen's height, where the numbers page is tall enough to stack a unit under its number.
  if (test.info().project.name === 'iPhone 15') await page.setViewportSize({ width: 393, height: 852 });
  await timedRun(page, 6);
  for (const id of ['live-big-field', 'live-small-pace']) {
    const { value, unit } = await page.getByTestId(id).evaluate((el) => {
      const v = el.querySelector('[data-value]')!;
      const box = (e: Element) => (({ left, right, top, bottom }) => ({ left, right, top, bottom }))(e.getBoundingClientRect());
      return { value: box(v), unit: box(v.parentElement!.lastElementChild!) };
    });
    expect(unit.left, `${id}: the unit is beside the dashes`).toBeGreaterThanOrEqual(value.right);
    expect(unit.bottom).toBeLessThanOrEqual(value.bottom + 2);
  }
});

test('location off: the clock runs from GO, and the summary and History show the time alone and say why @matrix', async ({ page }) => {
  await openTimed(page);
  await expect(page.getByTestId('run-location-off')).toContainText('Location is off. Only your time will be kept.');
  await page.getByTestId('run-start').tap();
  await expect(live(page)).toBeVisible({ timeout: 8000 });

  await page.clock.runFor(65_000);
  await expect.poll(async () => Number(await live(page).getAttribute('data-moving-sec')), { message: 'the clock counts' }).toBeGreaterThanOrEqual(65);
  await wake(page);
  await expect(page.getByTestId('live-note')).toHaveText('Location is off · only your time is kept');
  await expect(page.getByTestId('live-big'), 'no distance is known: the honest blank, not 0.00').toHaveText('--');
  await expect(page.getByTestId('live-small-time')).toContainText(/1:\d\d/);

  await holdFor(page, page.getByTestId('live-end'), 1250);
  const summary = page.getByTestId('run-summary');
  await expect(summary).toHaveAttribute('data-verdict', 'time-only');
  await expect(page.getByTestId('summary-plain')).toHaveText('Timed run');
  await expect(page.getByTestId('run-time-only')).toContainText(/1:\d\d/);
  await expect(summary).toContainText('only the time was kept: no distance, pace or route');
  await expect(summary).not.toContainText('never found a position');
  await expect(summary, 'nothing to try again on a finished run').not.toContainText('Try again');
  await expect(summary.getByRole('listitem').first()).toBeVisible();
  await checkLayout(page, { primary: page.getByTestId('summary-keep') });
  // The title is never pushed off the top, also at the largest text on a small phone (it scrolls then).
  await largestTextExact(page);
  await page.getByTestId('summary-plain').evaluate((el) => el.parentElement!.scrollTo(0, 0));
  await expect(page.getByTestId('summary-plain')).toBeInViewport({ ratio: 1 });

  await page.getByTestId('summary-keep').tap();
  await page.goto('./#/history');
  const row = page.getByTestId('history-run-row');
  await expect(row).toContainText(/1:\d\d/);
  await expect(row).toContainText('Time only');
  await expect(row, 'the title the summary gave it').toContainText('Timed run');
  await row.tap();
  await expect(page.getByRole('heading', { name: 'Timed run', exact: true })).toBeVisible();
  await expect(page.getByTestId('run-detail-plain')).toContainText('Location was off for AnyGym');
});

for (const { type, goal, says } of [
  { type: 'time', goal: '20 min', says: 'Goal: 20 min' },
  { type: 'intervals', goal: undefined, says: 'Intervals' },
  { type: 'free', goal: undefined, says: null },
])
  test(`the detail of a ${type} run with location off says its goal as stored: ${says ?? 'nothing'} @matrix`, async ({ page }) => {
    await page.goto('./');
    await dbPut(page, { runs: [{ id: 'timed', startedAt: T0.getTime() - 3_600_000, endedAt: T0.getTime() - 3_000_000, type, ...(goal ? { goal } : {}), movingSec: 600, elapsedSec: 600, distanceM: 0, points: [], gaps: [], splits: [], timeOnly: true }] });
    await page.goto('./#/history/run/timed');
    await expect(page.getByRole('heading', { name: 'Timed run', exact: true })).toBeVisible();
    if (says) await expect(page.getByTestId('timed-goal')).toHaveText(says);
    else await expect(page.getByTestId('timed-goal')).toHaveCount(0);
  });

test('a 30 min goal with location off: the summary says it, clear of the buttons @matrix', async ({ page }) => {
  await openTimed(page);
  await page.getByTestId('run-type-time').tap();
  await page.getByTestId('goal-sheet-time').getByRole('button', { name: '30 min', exact: true }).tap();
  await expect(page.getByTestId('goal-sheet-time')).toHaveCount(0);
  await waitOutCloseGuard(page);
  await page.getByTestId('run-start').tap();
  await expect(live(page)).toBeVisible({ timeout: 8000 });
  await page.clock.runFor(6000);
  await wake(page);
  await holdFor(page, page.getByTestId('live-end'), 1250);
  await expect(page.getByTestId('timed-goal')).toHaveText('Goal: 30 min');
  await neverMeet(page);
});
