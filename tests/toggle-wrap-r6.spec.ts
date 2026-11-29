import { expect, test, type Locator, type Page } from './fixtures';

// PLAN R6 (6): at the 320 pt floor with the largest text (every font 130%, as the tester did it), a
// toggle's long label ("Feet and inches", "Never (12)") stays inside its own segment: it wraps to a
// second line instead of painting over the next one. Every segment keeps a 44 pt or taller target.

test.use({ intake: 'fresh', serviceWorkers: 'block' });

test.beforeEach(() => {
  test.skip(test.info().project.name !== '320 floor', 'the 320 floor is the width the labels overflowed at');
});

const NEVER = ['barbell-back-squat', 'deadlift', 'dumbbell-bench-press', 'machine-lying-leg-curl', 'decline-bench-sit-up', 'cable-seated-close-grip-row', 'barbell-bench-press', 'dumbbell-row', 'pull-up', 'push-up', 'lat-pulldown', 'leg-press'];

async function draftAt(page: Page, step: string, answers: Record<string, unknown>) {
  await page.addInitScript(([s, a]) => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: s, answers: a })), [step, answers] as const);
  await page.goto('./');
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', step);
}

async function largestText(page: Page) {
  await page.evaluate(() => {
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size) el.style.fontSize = `${size * 1.3}px`;
    }
  });
}

/** Each option whose text paints outside its own segment, and each segment under 44 pt tall. */
const outside = (group: Locator) =>
  group.evaluate((g) => {
    const out: string[] = [];
    for (const b of g.querySelectorAll<HTMLElement>('[role="radio"]')) {
      const box = b.getBoundingClientRect();
      const r = document.createRange();
      r.selectNodeContents(b);
      for (const t of r.getClientRects()) if (t.width > 0 && (t.left < box.left - 0.5 || t.right > box.right + 0.5 || t.top < box.top - 0.5 || t.bottom > box.bottom + 0.5)) out.push(`${b.textContent} spills`);
      if (box.height < 44) out.push(`${b.textContent} ${box.height}pt tall`);
    }
    return out;
  });

test('R6 (6) the height unit toggle: "Feet and inches" inside its half at the largest text @matrix', async ({ page }) => {
  await draftAt(page, 'about', {});
  const group = page.getByTestId('height-unit');
  await group.getByRole('radio', { name: 'Feet and inches' }).tap();
  await largestText(page);
  expect(await outside(group)).toEqual([]);
});

test('R6 (6) the exercise deck toggle: "Never (12)" picked (bold) inside its third at the largest text @matrix', async ({ page }) => {
  await draftAt(page, 'exercises', { never: NEVER });
  const group = page.getByTestId('ex-mode');
  const never = group.getByRole('radio', { name: 'Never (12)' });
  await never.tap();
  await expect(never).toHaveAttribute('aria-checked', 'true');
  await largestText(page);
  expect(await outside(group)).toEqual([]);
});
