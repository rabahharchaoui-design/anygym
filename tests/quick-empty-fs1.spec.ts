import { expect, test, type Page } from './fixtures';
import { dbPut, shotOn, watchErrors } from './workout-helpers';
import { pastIntake, PROFILE, targetRows } from './helpers/quick';

// PLAN FS1: Quick's empty state says only what is true since D0 (bodyweight moves have sure demos):
// it is reached by thin gear together with what the person told us (a never list; PLAN Q3c: no
// longer a newer lifter alone, the gate asks the target rows),
// never because "bodyweight moves have no demos" (src/lib/__tests__/quickEmpty-fs1.test.ts pins the
// facts). The words and both buttons fit at every width, at the normal and the largest text size.

const WORDS = "We only build with moves we can show you, and too few of them suit this gym and what you've told us.";

/** The phone's largest text size, as the Monolith specs do it: every size and line height x1.3. */
async function largestText(page: Page) {
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('body *'));
    const sizes = els.map((el) => ({ el, size: parseFloat(getComputedStyle(el).fontSize), line: parseFloat(getComputedStyle(el).lineHeight) }));
    for (const { el, size, line } of sizes) {
      el.style.fontSize = `${size * 1.3}px`;
      if (Number.isFinite(line)) el.style.lineHeight = `${line * 1.3}px`;
    }
  });
  await page.waitForTimeout(150);
}

/** Everything in the empty box sits inside the screen and nothing is cut off by its own box. */
async function expectFits(page: Page) {
  const box = page.getByTestId('quick-empty');
  const problems = await box.evaluate((root) => {
    const out: string[] = [];
    const width = document.documentElement.clientWidth;
    for (const el of [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))]) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.left < -0.5 || r.right > width + 0.5)) out.push(`outside: ${el.tagName} ${el.textContent?.slice(0, 30)}`);
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') out.push(`cut off: ${el.tagName} ${el.textContent?.slice(0, 30)}`);
    }
    if (document.documentElement.scrollWidth > width + 1) out.push('the page scrolls sideways');
    return out;
  });
  expect(problems).toEqual([]);
  await expect(box.getByRole('button', { name: 'Add equipment' })).toBeVisible();
  await expect(box.getByRole('button', { name: 'Pick exercises myself' })).toBeVisible();
}

async function openEmpty(page: Page) {
  await page.goto('./#/quick');
  await expect(page.getByTestId('quick-empty')).toContainText('Not enough here to build one yet');
  await expect(page.getByTestId('quick-empty')).toContainText(WORDS);
  await expect(page.getByTestId('quick-empty')).not.toContainText(/bodyweight/i);
  await expect(targetRows(page)).toHaveCount(0);
}

test.describe('Quick empty state words (FS1)', () => {
  test('a never list at a gym with no equipment: the true words, fitting at normal and largest text @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page, []);
    await dbPut(page, { profile: [{ ...PROFILE, dislikes: { never: ['Bodyweight_Squat', 'Pushups', 'Incline_Push-Up', 'Handstand_Push-Ups', 'Single_Leg_Glute_Bridge', 'Butt_Lift_Bridge', 'crunch', 'Sit-Up'] } }] });
    await openEmpty(page);
    await expectFits(page);
    await shotOn(page, 'fs1', 'empty-never');
    await largestText(page);
    await expectFits(page);
    await shotOn(page, 'fs1', 'empty-never-largest');
    expect(errors).toEqual([]);
  });

  // PLAN Q3c (moved to the new rule): the empty state asks the target rows now, so a new lifter at a
  // gym with no equipment is no longer "Not enough here": Push and Legs build bodyweight workouts.
  test('a new lifter at a gym with no equipment: no empty state, the Push and Legs rows build, fitting at the largest text @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page, []);
    await dbPut(page, { profile: [{ ...PROFILE, intake: { ...PROFILE.intake, experience: 'new' } }] });
    await page.reload();
    await expect(page.getByTestId('build-card')).toBeVisible();
    await page.goto('./#/quick?min=30');
    await expect(page.getByTestId('target-rows')).toBeVisible();
    await expect(page.getByTestId('quick-empty')).toHaveCount(0);
    for (const t of ['push', 'legs']) await expect(page.locator(`[data-stage="choose"] [data-target="${t}"]`)).toHaveAttribute('data-available', 'true');
    await largestText(page);
    await shotOn(page, 'fs1', 'new-lifter-rows-largest');
    expect(errors).toEqual([]);
  });
});
