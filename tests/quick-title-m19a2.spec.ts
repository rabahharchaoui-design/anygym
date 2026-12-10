// PLAN M19a2 (G's ruling, Dec 10): a Quick workout built from a plan day is never titled as the plan
// day: "Quick · from Day 1 · Legs (hamstring focus)" on the finish screen, the History list and the
// History detail, whole and unclipped. It counts toward the weekly ring like any workout, and the plan
// stays (Today still has Day 1 up next). iPhone 15, iPhone SE and the 320 floor, normal and largest text.
import { expect, test, type Locator, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { largestText } from './helpers/largeText';
import { pickTarget, PROFILE } from './helpers/quick';
import { checkCurrent, dbPut, usePlan, watchErrors } from './workout-helpers';

const SHOTS = 'reports/monolith/m19a2';
// The Finish question is part of the journey: answered by hand here (tests/fixtures.ts).
test.use({ finishAsk: 'ask' });
const ON = ['iPhone 15', 'iPhone SE', '320 floor'];
const TITLE = 'Quick · from Day 1 · Legs (hamstring focus)';
const DAY1 = /^Next up: Day 1 · Legs \(hamstring focus\)/;

/** The element shows exactly `text`, none of it cut or past the screen's edge. */
async function whole(el: Locator, text: string) {
  await expect(el).toHaveText(text);
  const box = await el.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { cut: e.scrollWidth > e.clientWidth + 1, left: r.left, right: r.right, vw: innerWidth, ellipsis: getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth };
  });
  expect(box.cut, `${text}: not clipped`).toBe(false);
  expect(box.ellipsis).toBe(false);
  expect(box.left).toBeGreaterThanOrEqual(-0.5);
  expect(box.right).toBeLessThanOrEqual(box.vw + 0.5);
  // VoiceOver reads the same words (no hidden or swapped label).
  expect(await el.getAttribute('aria-label')).toBeNull();
}

/** Today → "Got N min?" → Your plan → one working set → Finish → Finish anyway. */
async function quickFromPlanDay(page: Page) {
  await usePlan(page);
  await dbPut(page, { profile: [PROFILE] });
  await page.reload();
  await page.getByTestId('build-card').tap();
  await pickTarget(page, 'plan');
  await page.getByTestId('quick-start').tap();
  await expect(checkCurrent(page)).toBeVisible();
  if (!(await checkCurrent(page).isEnabled())) {
    await page.getByTestId('weight-cell').first().tap();
    const sheet = page.getByRole('dialog', { name: 'Pick the weight', exact: true });
    await sheet.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(sheet).toHaveCount(0);
  }
  await checkCurrent(page).tap();
  await page.getByRole('button', { name: 'Back to the list' }).tap();
  // The workout's own list already says what it is.
  await expect(page.getByRole('heading', { name: TITLE, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await page.getByTestId('finish-ask').getByRole('button', { name: 'Finish anyway', exact: true }).tap();
  await expect(page).toHaveURL(/\/done$/);
}

for (const large of [false, true]) {
  test(`a Quick build of Day 1 is "Quick · from Day 1 · …" on Finish and in History, and fills the week ring (${large ? 'largest text' : 'normal text'}) @matrix`, async ({ page }) => {
    test.skip(!ON.includes(test.info().project.name), 'iPhone 15, iPhone SE and the 320 floor');
    const errors = watchErrors(page);
    await quickFromPlanDay(page);
    if (large) await largestText(page);

    // The finish screen: the title, and the weekly ring up by one (no workout before this one).
    await whole(page.locator('[data-seq="kicker"]'), TITLE);
    await expect(page.getByTestId('finish-week-count')).toHaveText(/^1 of \d$/);
    if (!large) {
      // The push and the celebration have settled: the title stops moving.
      const kicker = page.locator('[data-seq="kicker"]');
      let last = '';
      await expect
        .poll(async () => {
          const now = JSON.stringify(await kicker.boundingBox());
          const still = now === last;
          last = now;
          return still;
        }, { intervals: [300] })
        .toBe(true);
      await page.waitForTimeout(1500);
      await shotIn(page, SHOTS, 'finish');
    }
    await page.getByRole('button', { name: 'Done', exact: true }).tap();

    // Today: the plan stayed, Day 1 is still up next.
    await expect(page.getByTestId('day-card-title')).toHaveText(DAY1);

    // History: the row and the detail.
    await page.goto('./#/history');
    const row = page.getByTestId('history-row').first();
    await expect(row).toBeVisible();
    if (large) await largestText(page);
    await whole(row.locator('span').first().locator('span').first(), TITLE);
    if (!large) await shotIn(page, SHOTS, 'history');
    await row.tap();
    await expect(page).toHaveURL(/#\/history\/./);
    if (large) await largestText(page);
    await whole(page.getByRole('heading', { level: 1 }), TITLE);
    expect(errors).toEqual([]);
  });
}
