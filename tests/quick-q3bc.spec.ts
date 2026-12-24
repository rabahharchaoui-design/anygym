// PLAN Q3b and Q3c (SPEC 20.3): Quick's time chips 15, 30, 45 and 60 sit on the targets screen,
// preset to the one last used (kept on the profile, so a reload and Today's build card open on it);
// a target that cannot be built at the time picked says why in plain words and opens nothing; a
// picked target's deck is prebuilt, so Start (the Monolith primary action, pinned in the thumb zone)
// starts it with no swipe: Today, Quick, a target, Start is three taps to the first set.
// iPhone 15, iPhone SE, the 320 floor and the 17 Pro Max (440 x 956), normal and largest text.
import { expect, test, type Locator, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
// The exact 130%: every size read before any is set (largestText scales inherited sizes again at each
// level of nesting, which gave the deck's bar and hint line heights of 140 to 180 px, M18c).
import { largestTextExact as largestText } from './helpers/largeText';
import { card, counter, dbAll, dbPut, deckItems, DUMBBELLS, longestCatalogExercise, pastIntake, pickTarget, PROFILE, putOnTop, startButton, targetRow, threeTaps, usePlan, waitForTargets } from './helpers/quick';
import { asDoubleTap, doubleTap } from './helpers/touch';
import { bar185, checkCurrent, seedFinished, watchErrors } from './workout-helpers';

const SHOTS = 'reports/monolith/q3bc';
const ON = ['iPhone 15', 'iPhone SE', '320 floor', 'iPhone 17 Pro Max'];
const only = () => test.skip(!ON.includes(test.info().project.name), 'iPhone 15, iPhone SE, the 320 floor and the 17 Pro Max');

const pressed = (page: Page) => page.locator('[data-stage="choose"] [data-testid^="min-"][aria-pressed="true"]');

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

/**
 * The deck at any text size (the coordinator's Q3b review of the SE at the largest text): Start's words
 * on one line; the front card's photo, name and sets line whole inside the card, the card inside the
 * scroll area; no visible word of a card underneath over the front card's words; the hint right under
 * the bar (at most the section gap); Swap, Remove and Keep at least 44 pt and whole.
 */
async function deckHolds(page: Page) {
  const r = await page.evaluate(() => {
    const box = (e: Element | null) => (e ? e.getBoundingClientRect() : null);
    const inside = (a: DOMRect, b: DOMRect) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
    const meets = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const label = document.querySelector('[data-testid="quick-start"] button > span')!;
    const range = document.createRange();
    range.selectNodeContents(label);
    const lines = new Set(Array.from(range.getClientRects()).filter((q) => q.width > 0).map((q) => Math.round(q.top))).size;
    const screen = document.querySelector<HTMLElement>('[data-stage="deck"]')!;
    const front = document.querySelector('[data-testid="deck-card"]')!;
    const cardBox = box(front)!;
    const parts = { photo: box(front.firstElementChild), name: box(front.querySelector('[data-testid="deck-name"]')), sets: box(front.querySelector('[data-testid="deck-sets"]')), info: box(front.querySelector('[data-testid="deck-info"]')) };
    const out: string[] = [];
    for (const [k, b] of Object.entries(parts)) if (!b || !b.height || !inside(b, cardBox)) out.push(`${k} not whole in the card`);
    // Q5 known issue (320 floor): the why line is whole in the card (the card grows and the page scrolls), never wrapped out of view.
    const whyEl = front.querySelector('[data-testid="deck-why"]');
    const why = whyEl?.textContent?.trim() ? box(whyEl) : null;
    if (why && (!why.height || !inside(why, cardBox))) out.push('why line not whole in the card');
    // Q4 follow-up: the sets line is drawn (not wrapped out of view) and shows whole under the name.
    const setsEl = front.querySelector<HTMLElement>('[data-testid="deck-sets"]');
    const nameBox = parts.name;
    if (setsEl && parts.sets && nameBox && parts.sets.top < nameBox.bottom - 0.5) out.push('sets line not under the name');
    if (setsEl && parts.sets) {
      const hit = document.elementFromPoint(parts.sets.left + 4, parts.sets.top + parts.sets.height / 2);
      if (!hit || !front.contains(hit)) out.push('sets line not on screen');
    }
    if ((parts.photo?.height ?? 0) < 100) out.push(`photo ${parts.photo?.height} tall`);
    const scroller = screen.getBoundingClientRect();
    if (cardBox.left < scroller.left - 0.5 || cardBox.right > scroller.right + 0.5 || cardBox.top - scroller.top + screen.scrollTop < 0 || cardBox.bottom - scroller.top + screen.scrollTop > screen.scrollHeight + 0.5) out.push('card outside the scroll area');
    const frontWords = Array.from(front.querySelectorAll('h2, p')).map((e) => e.getBoundingClientRect()).filter((q) => q.height > 0);
    for (const under of Array.from(document.querySelectorAll('[data-under]'))) {
      if (Number(getComputedStyle(under).opacity) < 0.01) continue;
      for (const w of Array.from(under.querySelectorAll('h2, p'))) {
        if (getComputedStyle(w).visibility === 'hidden' || !w.textContent?.trim()) continue;
        const q = w.getBoundingClientRect();
        if (q.height > 0 && frontWords.some((f) => meets(f, q))) out.push(`under card words show: ${w.textContent.slice(0, 20)}`);
      }
    }
    const head = box(screen.querySelector('header'))!;
    const hint = box(document.querySelector('[data-testid="deck-hint"]'))!;
    const gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--space-5'));
    if (hint.top - head.bottom > gap + 0.5) out.push(`hint ${hint.top - head.bottom} px under the bar`);
    // PLAN Q4: Swap, Remove and Keep mirror the three swipes (Hide is in the info sheet).
    const buttons = ['deck-swap', 'deck-remove', 'deck-keep'].map((id) => {
      const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
      const b = el.getBoundingClientRect();
      return { id, w: b.width, h: b.height, cut: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 };
    });
    // Dec 12 (Grok feel audit): a button's words (a note included) stay inside their own button and never
    // meet another button's words or box.
    const els = ['deck-swap', 'deck-remove', 'deck-keep'].map((id) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!);
    const words = els.map((el) => {
      const rg = document.createRange();
      rg.selectNodeContents(el);
      return Array.from(rg.getClientRects()).filter((q) => q.width > 0 && q.height > 0);
    });
    els.forEach((el, i) => {
      const own = el.getBoundingClientRect();
      for (const q of words[i]!) if (!inside(q, own)) out.push(`${el.dataset.testid} words out of their button`);
      els.forEach((other, j) => {
        if (i === j) return;
        const ob = other.getBoundingClientRect();
        if (meets(own, ob)) out.push(`${el.dataset.testid} meets ${other.dataset.testid}`);
        for (const q of words[i]!) for (const r of words[j]!) if (meets(q, r)) out.push(`${el.dataset.testid} words meet ${other.dataset.testid} words`);
      });
    });
    return { lines, out, buttons };
  });
  expect(r.lines, 'Start on one line').toBe(1);
  expect(r.out).toEqual([]);
  for (const b of r.buttons) {
    expect(b.w, b.id).toBeGreaterThanOrEqual(44);
    expect(b.h, b.id).toBeGreaterThanOrEqual(44);
    expect(b.cut, `${b.id} whole`).toBe(false);
  }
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
    // Measured once the chip's press has let go: it springs back from scale(0.97) over 120 ms (base.css
    // .pressable), and a box read mid way is up to 0.7 px lower at the same layout place.
    await expect.poll(() => page.getByTestId('min-15').evaluate((e) => e.getAnimations().length)).toBe(0);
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
    await deckHolds(page);
    await shotIn(page, SHOTS, `start-picked${large ? '-largest' : ''}`);
    // Q4 follow-up: the longest name in the catalog on top: its name, info button and sets line whole.
    const longest = longestCatalogExercise();
    await putOnTop(page, longest);
    if (large) await largestText(page);
    await page.waitForTimeout(400);
    await page.getByTestId('deck-sets').scrollIntoViewIfNeeded();
    await deckHolds(page);
    await shotIn(page, 'reports/monolith/q4', `deck-longest${large ? '-largest' : ''}`);
    expect(errors).toEqual([]);
  });
}

for (const large of [false, true]) {
  const size = large ? 'largest text' : 'normal text';
  test(`the button notes stay in their own buttons: "No other option here" and "Last one stays" (${size}) @matrix`, async ({ page }) => {
    only();
    await pastIntake(page, DUMBBELLS);
    await page.goto('./#/quick?min=45');
    await waitForTargets(page);
    // DECK1 (Rabah, Dec 18): only a one-option slot runs out now: the Legs row's calf raise here.
    await pickTarget(page, 'legs');
    if (large) await largestText(page);
    await page.waitForTimeout(400);
    for (let i = 0; i < 8 && !/Calf Raise/.test((await page.getByTestId('deck-name').textContent())!); i++) {
      const was = await card(page).getAttribute('data-exercise');
      await page.getByTestId('deck-keep').tap();
      await expect(card(page)).not.toHaveAttribute('data-exercise', was!);
    }
    // Swap until nothing else fits: Swap says so for a moment, inside its own button.
    for (let i = 0; i < 12 && (await page.getByTestId('swap-label').textContent()) === 'Swap'; i++) {
      const before = await card(page).getAttribute('data-exercise');
      await page.getByTestId('deck-swap').tap();
      await expect.poll(async () => (await card(page).getAttribute('data-exercise')) !== before || (await page.getByTestId('swap-label').textContent()) !== 'Swap').toBe(true);
    }
    await expect(page.getByTestId('swap-label')).toHaveText('No other option here');
    await deckHolds(page);
    await shotIn(page, SHOTS, `note-swap${large ? '-largest' : ''}`);
    // Every move but one removed: Remove says the last one stays, inside its own button.
    await expect(page.getByTestId('swap-label')).toHaveText('Swap', { timeout: 4000 });
    // DECK1 (Rabah, Dec 18): from the deck's first card again (Remove walks the deck from its top).
    await page.getByRole('button', { name: 'Back to the workouts' }).tap();
    await pickTarget(page, 'legs');
    for (let i = 0; i < 12 && (await deckItems(page)).length > 1; i++) {
      const n = (await deckItems(page)).length;
      await page.getByTestId('deck-remove').tap();
      await expect.poll(async () => (await deckItems(page)).length).toBe(n - 1);
    }
    await page.getByTestId('deck-remove').tap();
    await expect(page.getByTestId('remove-label')).toHaveText('Last one stays');
    await deckHolds(page);
    await shotIn(page, SHOTS, `note-last${large ? '-largest' : ''}`);
  });
}

test.describe('Q3c: three taps', () => {
  test('without history: Today, Quick, a target, Start is the first set, no swipe @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await threeTaps(page, SHOTS);
    await shotIn(page, SHOTS, 'first-set');
    expect(errors).toEqual([]);
  });

  test('with history: the same three taps (the rows read the log first) @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await seedFinished(page, { 'barbell-back-squat': [1, 2, 3].map(() => ({ reps: 8, load: bar185 })) }, 1);
    await page.reload();
    await threeTaps(page, SHOTS);
    expect(errors).toEqual([]);
  });

  test('a double tap on Start starts one workout @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await page.goto('./#/quick?min=30');
    await waitForTargets(page);
    await pickTarget(page, 'push');
    await expect(startButton(page)).toHaveAttribute('data-commit', 'true');
    await doubleTap(page, startButton(page));
    await expect(checkCurrent(page)).toBeVisible();
    await page.waitForTimeout(800);
    const open = (await dbAll<{ endedAt?: number }>(page, 'sessions')).filter((s) => s.endedAt === undefined);
    expect(open).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test('the second tap of a double tap that closes a sheet over Start never starts the workout @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await page.goto('./#/quick?min=30');
    await waitForTargets(page);
    await pickTarget(page, 'push');
    // The top card was swapped away in two workouts before: Swap here asks "Hide it for good?".
    const id = (await card(page).getAttribute('data-exercise'))!;
    const profile = (await dbAll<Record<string, unknown>>(page, 'profile'))[0]!;
    await dbPut(page, { profile: [{ ...profile, dislikes: { lefts: { [id]: ['w1', 'w2'] } } }] });
    let spot = { x: 0, y: 0, width: 0, height: 0 };
    await asDoubleTap(
      async () => {
        await page.getByTestId('deck-swap').tap();
        const keep = page.getByTestId('hide-no');
        await expect(keep).toBeVisible();
        await keep.tap({ trial: true });
        spot = (await keep.boundingBox())!;
        const gap = await doubleTap(page, keep);
        await page.waitForTimeout(700);
        return gap;
      },
      async () => undefined,
      1,
    );
    await expect(page.getByTestId('hide-ask')).toHaveCount(0);
    await expect(card(page)).toBeVisible();
    // The closing button sat over Start: the second tap landed on Start and was held back.
    const under = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[data-testid="quick-start"]'), { x: spot.x + spot.width / 2, y: spot.y + spot.height / 2 });
    expect(under).toBe(true);
    expect((await dbAll<{ endedAt?: number }>(page, 'sessions')).filter((s) => s.endedAt === undefined)).toHaveLength(0);
    // A real tap later still starts it.
    await startButton(page).tap();
    await expect(checkCurrent(page)).toBeVisible();
    expect(errors).toEqual([]);
  });

  // PLAN D1 batch 4: Dead Bug's demo gives Abs its third sure bodyweight core move, so Abs builds here
  // too. The four targets that honestly still cannot be built with no equipment keep their reasons.
  test('a new lifter at a gym with no equipment builds Push, Legs and Abs, and starts Push in three taps @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page, []);
    await dbPut(page, { profile: [{ ...PROFILE, intake: { ...PROFILE.intake, experience: 'new', minutes: 30 } }] });
    await page.reload();
    await expect(page.getByTestId('build-card')).toBeVisible();
    await page.getByTestId('build-card').tap();
    await waitForTargets(page);
    await expect(page.getByTestId('quick-empty')).toHaveCount(0);
    for (const t of ['push', 'legs', 'abs'] as const) await expect(targetRow(page, t)).toHaveAttribute('data-available', 'true');
    for (const t of ['pull', 'chest', 'back', 'full'] as const) {
      await expect(targetRow(page, t)).toHaveAttribute('data-available', 'false');
      await expect(targetRow(page, t).getByTestId('target-missing')).not.toHaveText('');
    }
    await shotIn(page, SHOTS, 'new-lifter-no-gear');
    await pickTarget(page, 'push');
    await startButton(page).tap();
    await expect(checkCurrent(page)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a Quick build of the plan day still does not move the plan @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await usePlan(page);
    await dbPut(page, { profile: [PROFILE] });
    await page.reload();
    const before = (await dbAll<Record<string, unknown>>(page, 'planState'))[0];
    const taps = counter();
    await taps.tap(page.getByTestId('build-card'));
    await waitForTargets(page);
    await taps.tap(targetRow(page, 'plan'));
    await expect(card(page)).toBeVisible();
    await taps.tap(startButton(page));
    await expect(checkCurrent(page)).toBeVisible();
    expect(taps.count).toBe(3);
    const open = (await dbAll<{ endedAt?: number; quickStyle?: string }>(page, 'sessions')).filter((s) => s.endedAt === undefined);
    expect(open).toHaveLength(1);
    expect(open[0]!.quickStyle).toBe('plan');
    // The plan has not moved: the same next day, nothing marked done (starting may only fill in which
    // days of this week are still to do, Day 1 among them).
    const after = (await dbAll<{ nextDayIndex?: number; doneDays?: unknown[]; weekIndex?: number; pendingDayIndices?: number[] }>(page, 'planState'))[0]!;
    const { pendingDayIndices, ...rest } = after;
    const { pendingDayIndices: _was, ...restBefore } = before as typeof after;
    expect(rest).toEqual(restBefore);
    expect(pendingDayIndices ?? [0]).toContain(0);
    expect(errors).toEqual([]);
  });
});
