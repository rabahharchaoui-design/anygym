import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { dragFromX, mapLit, meter, meterMinutes, openBuilder, pickMinutes, settled, topId } from './helpers/builder';
import { card, pastIntake, swipe, waitForTargets } from './helpers/quick';
import { dbAll, watchErrors } from './workout-helpers';

// PLAN Q8 (SPEC 20.3 addendum): "Pick exercises myself" is the swipe builder: the minutes first, then
// a deck of single exercises, right or Add puts one in, left or Skip leaves it out, a live time meter,
// the coverage map, one Up next suggestion after an Add, Start when full, "Search the list" to the
// search picker. Every number on screen comes from useQuickBuilder. Shots: reports/monolith/q8/.

const SHOTS = 'reports/monolith/q8';
const startButton = (page: Page) => page.getByTestId('builder-start').locator('button');
const sessions = (page: Page) => dbAll<{ endedAt?: number; exerciseIds?: string[] }>(page, 'sessions');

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

/** Every control of the deck stage: inside the width, reachable above the bottom, 44 pt and up. */
async function fits(page: Page) {
  const w = await page.evaluate(() => document.documentElement.clientWidth);
  const vh = await page.evaluate(() => innerHeight);
  expect(await page.evaluate(() => document.querySelector('[data-builder]')!.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  for (const id of ['builder-skip', 'builder-add', 'builder-search']) {
    const loc = page.getByTestId(id);
    await loc.evaluate((e) => e.scrollIntoView({ block: 'nearest' }));
    const b = (await loc.boundingBox())!;
    expect(b.height, id).toBeGreaterThanOrEqual(44);
    expect(b.x, id).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, id).toBeLessThanOrEqual(w + 0.5);
    expect(b.y + b.height, id).toBeLessThanOrEqual(vh + 0.5);
  }
  // No word of the meter, the line or the card is cut with an ellipsis or spills out sideways.
  const spill = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-builder] p, [data-builder] h1, [data-builder] h2, [data-builder] button')).flatMap((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && (r.right > document.documentElement.clientWidth + 0.5 || e.scrollWidth > e.clientWidth + 1) ? [e.textContent ?? ''] : [];
    }),
  );
  expect(spill).toEqual([]);
  // Nor cut at the bottom of the card: its name, sets and line sit inside it.
  const cut = await page.evaluate(() => {
    const top = document.querySelector('[data-testid="deck-card"]');
    if (!top) return [];
    const box = top.getBoundingClientRect();
    return ['deck-name', 'deck-sets', 'deck-why'].flatMap((id) => {
      const r = top.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect();
      return r && r.bottom > box.bottom + 0.5 ? [id] : [];
    });
  });
  expect(cut).toEqual([]);
}

test.describe('Quick swipe builder (Q8)', () => {
  test('the minutes first (the usual chip picked); Back returns to the choose screen with nothing saved', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await openBuilder(page, 30);
    await expect(page.getByTestId('min-30')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: 'How long?' })).toBeVisible();
    await shotIn(page, SHOTS, 'duration');
    await page.getByRole('button', { name: 'Back to the workouts' }).tap();
    await waitForTargets(page);
    expect(await sessions(page)).toHaveLength(0);
    // In and out of the deck: Back goes to the minutes, then to the choose screen, still nothing saved.
    await page.getByTestId('pick-myself').tap();
    await pickMinutes(page, 45);
    await expect(meter(page)).toHaveAttribute('aria-valuemax', '45');
    await page.getByTestId('builder-add').tap();
    await expect.poll(() => meterMinutes(page)).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Back to how long' }).tap();
    await expect(page.getByTestId('builder-time')).toBeVisible();
    await page.getByRole('button', { name: 'Back to the workouts' }).tap();
    await waitForTargets(page);
    expect(await sessions(page)).toHaveLength(0);
    expect(errors).toEqual([]);
  });

  test('Add and Skip by swipe and by button: the meter and the map change after an Add, never after a Skip; Undo', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await openBuilder(page, 30);
    await pickMinutes(page, 30);
    expect(await meterMinutes(page)).toBe(0);
    expect(await mapLit(page)).toBe('');
    await expect(page.getByTestId('builder-start')).toBeHidden();
    // Skip by swipe: the next card, the meter and the map unchanged.
    const first = await topId(page);
    await swipe(page, -260);
    await expect.poll(() => topId(page)).not.toBe(first);
    expect(await meterMinutes(page)).toBe(0);
    expect(await mapLit(page)).toBe('');
    await expect(page.getByTestId('up-next')).toHaveCount(0);
    // Add by swipe: the meter fills, the map lights, Start shows, one Up next suggestion.
    await settled(page);
    const second = await topId(page);
    await swipe(page, 260);
    await expect.poll(() => meterMinutes(page)).toBeGreaterThan(0);
    const one = await meterMinutes(page);
    expect(await mapLit(page)).not.toBe('');
    await expect(page.getByTestId('builder-meta')).toContainText('1 exercise');
    await expect(page.getByTestId('builder-start')).toBeVisible();
    await expect(page.getByTestId('up-next')).toBeVisible();
    expect(await topId(page)).not.toBe(second);
    await shotIn(page, SHOTS, 'suggestion');
    // Skip the suggestion by button: back to the deck, nothing added.
    await page.getByTestId('builder-skip').tap();
    await expect(page.getByTestId('up-next')).toHaveCount(0);
    expect(await meterMinutes(page)).toBe(one);
    // Add by button.
    await settled(page);
    await page.getByTestId('builder-add').tap();
    await expect.poll(() => meterMinutes(page)).toBeGreaterThan(one);
    await expect(page.getByTestId('builder-meta')).toContainText('2 exercises');
    await shotIn(page, SHOTS, 'mid-build');
    // Undo drops the last answer: one exercise again.
    await page.getByTestId('builder-undo').tap();
    await expect.poll(() => meterMinutes(page)).toBe(one);
    expect(errors).toEqual([]);
  });

  test('accepting a suggestion adds exactly that move, with one tap', async ({ page }) => {
    await pastIntake(page);
    await openBuilder(page, 45);
    await pickMinutes(page, 45);
    await page.getByTestId('builder-add').tap();
    await expect(page.getByTestId('up-next')).toBeVisible();
    await settled(page);
    const suggested = await topId(page);
    const before = await meterMinutes(page);
    await page.getByTestId('builder-add').tap();
    await expect.poll(() => meterMinutes(page)).toBeGreaterThan(before);
    // No suggestion after a suggestion: the deck again.
    await expect(page.getByTestId('up-next')).toHaveCount(0);
    expect(await topId(page)).not.toBe(suggested);
    await expect(page.getByTestId('builder-meta')).toContainText('2 exercises');
  });

  test('buttons only, no swipe at all: add until full, Start becomes the main button and opens the first set', async ({ page }) => {
    const errors = watchErrors(page);
    await pastIntake(page);
    await openBuilder(page, 30);
    await pickMinutes(page, 15);
    let added = 0;
    for (let i = 0; i < 30; i++) {
      await settled(page);
      if ((await startButton(page).getAttribute('data-variant')) === 'primary') break;
      await page.getByTestId('builder-add').tap();
      added++;
      await expect(page.getByTestId('builder-meta')).toContainText(`${added} exercise`);
    }
    await expect(startButton(page)).toHaveAttribute('data-variant', 'primary');
    // PLAN M17e: Start commits (a double tap's second tap never reaches it); Add and Skip do not.
    await expect(startButton(page)).toHaveAttribute('data-commit', 'true');
    await expect(page.locator('[data-builder] [data-commit]')).toHaveCount(1);
    // Full: within the minutes plus the lib's allowed overshoot for the last add (lib/quickShow.ts
    // FIT_SLACK, 2 min); the meter shows the hook's own total, even when it is over the chip.
    expect(await meterMinutes(page)).toBeLessThanOrEqual(15 + 2);
    await expect(page.getByTestId('builder-minutes')).toHaveText(String(await meterMinutes(page)));
    await shotIn(page, SHOTS, 'full');
    await startButton(page).tap();
    await expect(page.getByTestId('check-current')).toBeVisible();
    const open = (await sessions(page)).filter((s) => s.endedAt === undefined);
    expect(open).toHaveLength(1);
    expect(open[0]!.exerciseIds).toHaveLength(added);
    expect(errors).toEqual([]);
  });

  test('a swipe that starts at the screen edge is left alone (the back gesture); one from the card adds', async ({ page }) => {
    await pastIntake(page);
    await openBuilder(page, 30);
    await pickMinutes(page, 30);
    await settled(page);
    const first = await topId(page);
    await dragFromX(page, 10, 240);
    await page.waitForTimeout(500);
    expect(await topId(page)).toBe(first);
    expect(await meterMinutes(page)).toBe(0);
    const box = (await card(page).boundingBox())!;
    await dragFromX(page, Math.round(box.x + box.width / 2), 240);
    await expect.poll(() => meterMinutes(page)).toBeGreaterThan(0);
  });

  test('Search the list opens the search picker', async ({ page }) => {
    await pastIntake(page);
    await openBuilder(page, 30);
    await pickMinutes(page, 30);
    await page.getByTestId('builder-search').tap();
    await expect(page.getByRole('dialog', { name: 'Add exercise' })).toBeVisible();
  });

  test('an honest end of the pool: every move skipped says so; Start works with what was added', async ({ page }) => {
    test.setTimeout(120_000);
    // A gym with no equipment: the few bodyweight moves with sure demos.
    await pastIntake(page, []);
    await openBuilder(page, 60);
    await pickMinutes(page, 60);
    await page.getByTestId('builder-add').tap();
    await expect(page.getByTestId('builder-meta')).toContainText('1 exercise');
    for (let i = 0; i < 40; i++) {
      await settled(page);
      if (await page.getByTestId('builder-end').count()) break;
      await page.getByTestId('builder-skip').tap();
    }
    await expect(page.getByTestId('builder-end')).toHaveAttribute('data-ended', 'moves');
    await expect(page.getByTestId('builder-end')).toContainText('That was every move here');
    await expect(page.getByTestId('builder-meta')).toContainText('1 exercise');
    await expect(startButton(page)).toHaveAttribute('data-variant', 'primary');
    await startButton(page).tap();
    await expect(page.getByTestId('check-current')).toBeVisible();
  });

  test('fits at every size and at the largest text: nothing cut, 44 pt targets @matrix', async ({ page }) => {
    await pastIntake(page);
    await openBuilder(page, 30);
    await pickMinutes(page, 30);
    await fits(page);
    await page.getByTestId('builder-add').tap();
    await expect(page.getByTestId('up-next')).toBeVisible();
    await fits(page);
    await largestText(page);
    await fits(page);
    await shotIn(page, SHOTS, 'largest-text');
  });
});

test.describe('Quick swipe builder with Reduce Motion (Q8)', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no tilt or flight, a fade: swipe and buttons still add and skip', async ({ page }) => {
    await pastIntake(page);
    await openBuilder(page, 30);
    await pickMinutes(page, 30);
    await expect(card(page)).toHaveAttribute('data-reduced', 'true');
    const first = await topId(page);
    await page.getByTestId('builder-skip').tap();
    await expect.poll(() => topId(page)).not.toBe(first);
    await settled(page);
    await swipe(page, 260);
    await expect.poll(() => meterMinutes(page)).toBeGreaterThan(0);
    await expect(page.getByTestId('up-next')).toBeVisible();
  });
});
