// PLAN Q3b and Q3c (SPEC 20.3): Quick's time chips 15, 30, 45 and 60 sit on the targets screen,
// preset to the one last used (kept on the profile, so a reload and Today's build card open on it);
// a target that cannot be built at the time picked says why in plain words and opens nothing; a
// picked target's deck is prebuilt, so Start (the Monolith primary action, pinned in the thumb zone)
// starts it with no swipe: Today, Quick, a target, Start is three taps to the first set.
// iPhone 15, iPhone SE, the 320 floor and the 17 Pro Max (440 x 956), normal and largest text.
import { expect, test, type Locator, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { largestText } from './helpers/largeText';
import { card, dbAll, DUMBBELLS, pastIntake, pickTarget, targetRow, waitForTargets } from './helpers/quick';
import { watchErrors } from './workout-helpers';

const SHOTS = 'reports/monolith/q3bc';
const ON = ['iPhone 15', 'iPhone SE', '320 floor', 'iPhone 17 Pro Max'];
const only = () => test.skip(!ON.includes(test.info().project.name), 'iPhone 15, iPhone SE, the 320 floor and the 17 Pro Max');

const pressed = (page: Page) => page.locator('[data-stage="choose"] [data-testid^="min-"][aria-pressed="true"]');
const startButton = (page: Page) => page.getByTestId('quick-start').getByRole('button');

/** Nothing on screen is cut by its own box, and the page never scrolls sideways. */
async function nothingClipped(page: Page, scope: string) {
  const problems = await page.locator(scope).evaluate((root) => {
    const out: string[] = [];
    const width = document.documentElement.clientWidth;
    for (const el of [root, ...Array.from(root.querySelectorAll<HTMLElement>('button, h1, h2, p, span'))]) {
      const r = el.getBoundingClientRect();
      // The top bar's compact title is a decorative copy (aria-hidden) that may end in an ellipsis.
      if (!r.width || el.closest('[aria-hidden="true"]')) continue;
      if (r.left < -0.5 || r.right > width + 0.5) out.push(`outside: ${el.tagName} ${el.textContent?.slice(0, 30)}`);
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') out.push(`cut: ${el.tagName} ${el.textContent?.slice(0, 30)}`);
    }
    if (document.documentElement.scrollWidth > width + 1) out.push('the page scrolls sideways');
    return out;
  });
  expect(problems).toEqual([]);
}

/** At least 44 pt, whole on the screen without scrolling, and the top thing at its centre. */
async function onScreen(page: Page, el: Locator) {
  const box = (await el.boundingBox())!;
  const vh = page.viewportSize()!.height;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(vh + 0.5);
  expect(await el.evaluate((e) => {
    const r = e.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && (hit === e || e.contains(hit));
  })).toBe(true);
}

for (const large of [false, true]) {
  const size = large ? 'largest text' : 'normal text';

  test(`Q3b: the four times on the targets screen, the last one used preset after a reload and from Today (${size}) @matrix`, async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page, DUMBBELLS);
    // The intake said 45: Today's card and Quick open on 45 the first time.
    await expect(page.getByTestId('build-card')).toContainText('Got 45 min?');
    await page.getByTestId('build-card').tap();
    await waitForTargets(page);
    for (const m of [15, 30, 45, 60]) await expect(page.getByTestId(`min-${m}`)).toBeVisible();
    await expect(pressed(page)).toHaveAttribute('data-testid', 'min-45');
    await page.getByTestId('min-15').tap();
    await expect(pressed(page)).toHaveAttribute('data-testid', 'min-15');
    await expect.poll(async () => (await dbAll<{ quickIdeas?: { minutes?: number } }>(page, 'profile'))[0]?.quickIdeas?.minutes).toBe(15);
    await page.reload();
    await waitForTargets(page);
    await expect(pressed(page)).toHaveAttribute('data-testid', 'min-15');
    // From Today again: the card says the time it opens on, and Quick opens on it.
    await page.goto('./');
    await expect(page.getByTestId('build-card')).toContainText('Got 15 min?');
    await page.getByTestId('build-card').tap();
    await waitForTargets(page);
    await expect(pressed(page)).toHaveAttribute('data-testid', 'min-15');
    // Opened with no time in its address (a link, a restored tab): the last used one too.
    await page.goto('./#/quick');
    await waitForTargets(page);
    await expect(pressed(page)).toHaveAttribute('data-testid', 'min-15');
    if (large) await largestText(page);
    await nothingClipped(page, '[data-stage="choose"]');
    for (const m of [15, 30, 45, 60]) expect((await page.getByTestId(`min-${m}`).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(errors).toEqual([]);
  });

  test(`Q3b: a target that cannot be built at 15 min says why and opens nothing; the time changes rows in place (${size}) @matrix`, async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page, DUMBBELLS);
    await page.goto('./#/quick?min=45');
    await waitForTargets(page);
    if (large) await largestText(page);
    const legs = targetRow(page, 'legs');
    await expect(legs).toHaveAttribute('data-available', 'true');
    // The chip is brought fully on screen first (the tap itself would scroll it there).
    await page.getByTestId('min-15').scrollIntoViewIfNeeded();
    const chipBefore = (await page.getByTestId('min-15').boundingBox())!;
    const rowsBefore = (await page.getByTestId('target-rows').boundingBox())!;
    await shotIn(page, SHOTS, `targets-45${large ? '-largest' : ''}`);
    await page.getByTestId('min-15').tap();
    // Legs at this dumbbell gym is longer than 15 min: the row says so, in plain words, and is no button.
    await expect(legs).toHaveAttribute('data-available', 'false');
    await expect(legs.getByTestId('target-missing')).toHaveText('Legs does not fit 15 min here. Try another time.');
    expect(await legs.evaluate((e) => e.tagName)).not.toBe('BUTTON');
    // The chips and the top of the rows stay where they were (no jump under the finger).
    expect((await page.getByTestId('min-15').boundingBox())!.y).toBeCloseTo(chipBefore.y, 0);
    expect((await page.getByTestId('target-rows').boundingBox())!.y).toBeCloseTo(rowsBefore.y, 0);
    await shotIn(page, SHOTS, `targets-15${large ? '-largest' : ''}`);
    await legs.scrollIntoViewIfNeeded();
    await nothingClipped(page, '[data-stage="choose"]');
    await shotIn(page, SHOTS, `cannot-build-15${large ? '-largest' : ''}`);
    // A tap on it starts nothing and opens no deck: no Start for a workout that is not there.
    await legs.tap();
    await page.waitForTimeout(400);
    await expect(card(page)).toHaveCount(0);
    await expect(page.getByTestId('quick-start')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test(`Q3b: with a target picked, Start is the primary action, at least 44 pt and on screen without scrolling (${size}) @matrix`, async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page, DUMBBELLS);
    await page.goto('./#/quick?min=45');
    await waitForTargets(page);
    await pickTarget(page, 'push');
    if (large) await largestText(page);
    await expect(startButton(page)).toHaveAttribute('data-variant', 'primary');
    await expect(startButton(page)).toHaveText('Start workout');
    await expect(startButton(page)).toBeEnabled();
    await onScreen(page, startButton(page));
    await nothingClipped(page, '[data-bottom-cta]');
    await shotIn(page, SHOTS, `start-picked${large ? '-largest' : ''}`);
    expect(errors).toEqual([]);
  });
}
