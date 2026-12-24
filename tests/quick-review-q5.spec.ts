// PLAN Q5 (SPEC 20.3, 13): the review list under the Quick deck. Drag a row by its handle (or tap the
// handle: Move up and Move down), Remove (this workout only, Undo), Add an exercise from the builder's
// pool (never a duplicate), the abs finisher (only from sure core moves, else the plain reason) and the
// gear for this workout (never written to the gym), with the lib's minutes beside Start, which stays
// on screen at every scroll position. The order is kept across a reload and is the order the workout
// starts with. iPhone 15, iPhone SE, the 320 floor and the 17 Pro Max (440 x 956), normal and largest text.
import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { largestTextExact as largestText } from './helpers/largeText';
import { card, dbAll, deckItems, pastIntake, pickTarget, PROFILE, waitForTargets } from './helpers/quick';
import { doubleTap, stillBox, touchDragVertical, touchStroke, waitOutCloseGuard } from './helpers/touch';
import { dbPut, watchErrors } from './workout-helpers';

const SHOTS = 'reports/monolith/q5';
const ON = ['iPhone 15', 'iPhone SE', '320 floor', 'iPhone 17 Pro Max'];
const only = () => test.skip(!ON.includes(test.info().project.name), 'iPhone 15, iPhone SE, the 320 floor and the 17 Pro Max');

const list = (page: Page) => page.getByTestId('review-list');
const rows = (page: Page) => page.getByTestId('review-row');
const rowIds = (page: Page) => rows(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise')!));
const minutes = (page: Page) => page.getByTestId('review-minutes').textContent();
const start = (page: Page) => page.getByTestId('quick-start').getByRole('button');

async function openChest(page: Page) {
  await page.goto('./#/quick?min=45');
  await waitForTargets(page);
  await pickTarget(page, 'chest');
  await stillBox(card(page));
}

/** Start's button is whole inside the screen. */
async function startOnScreen(page: Page) {
  const b = (await start(page).boundingBox())!;
  const vh = page.viewportSize()!.height;
  expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.y + b.height).toBeLessThanOrEqual(vh + 0.5);
}

/** Scrolls the deck page by steps to the end: Start is on screen at every position; at the end nothing of the list is under it. */
async function scrollThrough(page: Page) {
  const scroller = page.locator('[data-scroller][data-review]');
  const { sh, ch } = await scroller.evaluate((s) => ({ sh: s.scrollHeight, ch: s.clientHeight }));
  for (let y = 0; y <= sh - ch + 120; y += 120) {
    await scroller.evaluate((s, top) => (s.scrollTop = top), y);
    await page.waitForTimeout(60);
    await startOnScreen(page);
  }
  // The pinned minutes line sits on Start: nothing of the list is under either at the end.
  const cta = (await page.getByTestId('review-minutes').boundingBox())!;
  for (const id of ['review-gear', 'review-add']) {
    const b = (await page.getByTestId(id).boundingBox())!;
    expect(b.y + b.height, `${id} clear of Start at the end`).toBeLessThanOrEqual(cta.y + 0.5);
  }
  const last = (await rows(page).last().getByTestId('review-remove').boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual(cta.y + 0.5);
}

test.describe('Q5: the review list under the deck', () => {
  test('the deck is first, the list is under it in the deck order, Start stays on screen while scrolling @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await openChest(page);
    // The deck is the first thing: the card on screen, the list below the fold. Dec 12: the page scrolls, so up is the page's (no up swipe).
    const vh = page.viewportSize()!.height;
    expect((await card(page).boundingBox())!.y).toBeLessThan(vh / 2);
    expect((await list(page).boundingBox())!.y).toBeGreaterThanOrEqual((await page.getByTestId('deck-keep').boundingBox())!.y);
    await expect(page.getByTestId('deck')).not.toHaveAttribute('data-up', /.*/);
    expect(await rowIds(page)).toEqual(await deckItems(page));
    await expect(page.getByTestId('review-minutes')).toHaveText(/~\d+ min/);
    expect(await minutes(page)).toBe(await page.getByTestId('curate-meta').textContent());
    await shotIn(page, SHOTS, 'deck-top');
    await scrollThrough(page);
    await shotIn(page, SHOTS, 'review-list');
    // Every row: name, sets line, a handle and a Remove of 44 pt at least, named for VoiceOver.
    const n = await rows(page).count();
    for (let i = 0; i < n; i++) {
      const row = rows(page).nth(i);
      const name = (await row.locator('[class*="name"]').textContent())!;
      await expect(row.getByTestId('review-sets')).toHaveText(/\d/);
      for (const [id, label] of [['review-handle', `Move ${name}`], ['review-remove', `Remove ${name} from this workout`]] as const) {
        const b = (await row.getByTestId(id).boundingBox())!;
        expect(b.width).toBeGreaterThanOrEqual(44);
        expect(b.height).toBeGreaterThanOrEqual(44);
        await expect(row.getByTestId(id)).toHaveAttribute('aria-label', label);
      }
    }
    expect(errors).toEqual([]);
  });

  test('Move up and Move down (keyboard and VoiceOver): the order changes, the minutes do not, kept across a reload, the workout starts in it @matrix', async ({ page }) => {
    only();
    await pastIntake(page);
    await openChest(page);
    const before = await rowIds(page);
    const mins = await minutes(page);
    await rows(page).last().getByTestId('review-handle').scrollIntoViewIfNeeded();
    await rows(page).last().getByTestId('review-handle').click();
    await expect(page.getByTestId('move-sheet')).toBeVisible();
    await expect(page.getByTestId('move-down')).toBeDisabled();
    await page.getByTestId('move-up').click();
    await expect.poll(() => rowIds(page)).not.toEqual(before);
    const moved = await rowIds(page);
    expect([...moved].sort()).toEqual([...before].sort());
    expect(await minutes(page)).toBe(mins);
    await page.getByTestId('move-done').click();
    await expect(page.getByTestId('move-sheet')).toHaveCount(0);
    await waitOutCloseGuard(page);
    expect(await deckItems(page)).toEqual(moved);
    // Leaving and coming back (a reload): the same order.
    await page.reload();
    await expect(card(page)).toBeVisible();
    expect(await rowIds(page)).toEqual(moved);
    await start(page).click();
    await expect(page).toHaveURL(/#\/workout\//);
    const sessions = await dbAll<{ exerciseIds: string[]; endedAt?: number }>(page, 'sessions');
    expect(sessions.find((s) => !s.endedAt)!.exerciseIds).toEqual([...new Set(moved)]);
  });

  test('a row dragged by its handle moves; the minutes stay', async ({ page }) => {
    only();
    await pastIntake(page);
    await openChest(page);
    const before = await rowIds(page);
    const mins = await minutes(page);
    const first = rows(page).first();
    const h = (await first.boundingBox())!.height;
    await page.locator('[data-scroller][data-review]').evaluate((s) => (s.scrollTop = s.scrollHeight));
    // Mid drag (the row follows the finger), for the screenshot; then released where it is.
    const handle = rows(page).last().getByTestId('review-handle');
    const hb = (await handle.boundingBox())!;
    const at = { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2, dy: -h * 0.8 };
    await handle.evaluate(async (el, p) => {
      const fire = (type: string, y: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 38, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: y, buttons: type === 'pointerup' ? 0 : 1, button: 0 }));
      fire('pointerdown', p.y);
      for (let i = 1; i <= 8; i++) {
        await new Promise((r) => setTimeout(r, 24));
        fire('pointermove', p.y + (p.dy * i) / 8);
      }
    }, at);
    await shotIn(page, SHOTS, 'mid-drag');
    await handle.evaluate((el, p) => el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 38, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y + p.dy })), at);
    await page.waitForTimeout(400);
    await touchDragVertical(page, rows(page).last().getByTestId('review-handle'), -h * 1.6);
    await shotIn(page, SHOTS, 'after-drag');
    await expect.poll(() => rowIds(page)).not.toEqual(before);
    expect([...(await rowIds(page))].sort()).toEqual([...before].sort());
    expect(await minutes(page)).toBe(mins);
    expect(await deckItems(page)).toEqual(await rowIds(page));
  });

  test('Remove on a row: this workout only, the minutes change, Undo puts it back @matrix', async ({ page }) => {
    only();
    await pastIntake(page);
    await openChest(page);
    const before = await rowIds(page);
    const mins = await minutes(page);
    const row = rows(page).nth(1);
    await row.getByTestId('review-remove').scrollIntoViewIfNeeded();
    await row.getByTestId('review-remove').click();
    await expect.poll(() => rowIds(page)).toEqual(before.filter((_, i) => i !== 1));
    expect(await minutes(page)).not.toBe(mins);
    await page.getByTestId('deck-hint').getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => rowIds(page)).toEqual(before);
    expect(await minutes(page)).toBe(mins);
  });

  test('Add an exercise: the pool without the list, added at the end with its sets, the minutes go up @matrix', async ({ page }) => {
    only();
    await pastIntake(page);
    await openChest(page);
    const before = await rowIds(page);
    const mins = await minutes(page);
    await page.getByTestId('review-add').scrollIntoViewIfNeeded();
    await page.getByTestId('review-add').click();
    await expect(page.getByTestId('add-sheet')).toBeVisible();
    await shotIn(page, SHOTS, 'add-picker');
    const offered = await page.getByTestId('add-option').evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise')!));
    expect(offered.length).toBeGreaterThan(0);
    for (const id of before) expect(offered).not.toContain(id);
    const pick = offered[0]!;
    await page.getByTestId('add-option').first().click();
    await expect(page.getByTestId('add-sheet')).toHaveCount(0);
    await expect.poll(() => rowIds(page)).toEqual([...before, pick]);
    await expect(rows(page).last().getByTestId('review-sets')).toHaveText(/\d/);
    expect(await minutes(page)).not.toBe(mins);
    // Never twice: the sheet no longer offers it.
    await waitOutCloseGuard(page);
    await page.getByTestId('review-add').click();
    await expect(page.getByTestId('add-sheet')).toBeVisible();
    expect(await page.getByTestId('add-option').evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise')))).not.toContain(pick);
  });

  // PLAN D1 batch 4: Dead Bug's demo made three core moves we can show, and the chest and push days now
  // end on the machine fly, not the crunch, so the finisher builds there. To keep checking that it is
  // not shown when the lib cannot build one, the person has hidden sit-up and dead bug for good: the
  // crunch is the only core move left, one short of the finisher's two.
  test('the abs finisher is not shown when the lib cannot build one (sit-up and dead bug hidden: one core move left) @matrix', async ({ page }) => {
    only();
    await pastIntake(page);
    await dbPut(page, { profile: [{ ...PROFILE, dislikes: { never: ['dead-bug', 'Dead_Bug', 'Sit-Up'] } }] });
    for (const t of ['chest', 'push'] as const) {
      // The tab's kept deck goes BEFORE the page is left. The second pass's goto is the URL already open
      // (the chest deck keeps #/quick?min=45), which WebKit loads afresh: that page brings the kept deck
      // back (3.5f, by design) and saves it again a moment after load, so a clear made after the goto
      // could land before that save and the reload would open the deck, not the rows.
      await page.evaluate(() => sessionStorage.clear());
      await page.goto('./#/quick?min=45');
      await page.reload();
      await waitForTargets(page);
      await pickTarget(page, t);
      await expect(page.locator('[data-testid="review-row"][data-exercise="dead-bug"], [data-testid="review-row"][data-exercise="Sit-Up"]')).toHaveCount(0);
      await expect(page.getByTestId('review-add')).toBeAttached();
      await expect(page.getByTestId('review-finisher')).toHaveCount(0);
      await expect(page.getByText('Not enough core moves')).toHaveCount(0);
    }
  });

  test('the abs finisher: on adds the lib moves and minutes, off takes them out @matrix', async ({ page }) => {
    only();
    await pastIntake(page);
    await openChest(page);
    // PLAN D1 batch 4: the chest day ends on the machine fly now and three core moves have a sure demo
    // (crunch, sit-up, dead bug), all free: the lib builds the finisher straight away (two of them).
    await expect(page.locator('[data-testid="review-row"][data-exercise="crunch"]')).toHaveCount(0);
    await expect(page.getByTestId('review-finisher')).toBeVisible();
    const before = await rowIds(page);
    const mins = await minutes(page);
    const sw = page.getByTestId('review-finisher').getByRole('switch');
    await sw.scrollIntoViewIfNeeded();
    await expect(sw).toBeEnabled();
    await expect(page.getByTestId('review-finisher')).toContainText(/about \d+ min more/);
    await page.getByTestId('review-finisher').locator('label').click();
    await expect(sw).toBeChecked();
    await expect.poll(async () => (await rowIds(page)).length).toBe(before.length + 2);
    expect((await rowIds(page)).slice(0, before.length)).toEqual(before);
    expect(await minutes(page)).not.toBe(mins);
    await shotIn(page, SHOTS, 'finisher-on');
    await page.getByTestId('review-finisher').locator('label').click();
    await expect.poll(() => rowIds(page)).toEqual(before);
    expect(await minutes(page)).toBe(mins);
    // On, then one of its moves removed from the list: it turns off, its other move leaves, one line says so.
    await page.getByTestId('review-finisher').locator('label').click();
    await expect.poll(async () => (await rowIds(page)).length).toBe(before.length + 2);
    const sit = page.locator('[data-testid="review-row"][data-exercise="Sit-Up"]');
    await sit.getByTestId('review-remove').scrollIntoViewIfNeeded();
    await sit.getByTestId('review-remove').click();
    await expect.poll(() => rowIds(page)).toEqual(before);
    expect(await minutes(page)).toBe(mins);
    await expect(page.getByTestId('deck-hint')).toContainText('Abs finisher off: it no longer fits this workout.');
    await expect(page.getByTestId('review-finisher').getByRole('switch')).not.toBeChecked();
  });

  test('gear for this workout: a piece turned off changes the list and the minutes, never the gym @matrix', async ({ page }) => {
    only();
    await pastIntake(page);
    const gymsBefore = JSON.stringify(await dbAll(page, 'gyms'));
    await openChest(page);
    const before = await rowIds(page);
    await page.getByTestId('review-gear').scrollIntoViewIfNeeded();
    await page.getByTestId('review-gear').click();
    await expect(page.getByTestId('gear-sheet')).toBeVisible();
    await shotIn(page, SHOTS, 'gear-open');
    const gear = (await page.getByTestId('gear-choice').first().getAttribute('data-gear'))!;
    const choice = page.locator(`[data-testid="gear-choice"][data-gear="${gear}"]`);
    await choice.locator('label').click();
    await expect(choice.getByRole('switch')).not.toBeChecked();
    await expect.poll(() => rowIds(page)).not.toEqual(before);
    // The switch stays where it was (the gym's order), off.
    expect(await page.getByTestId('gear-choice').first().getAttribute('data-gear')).toBe(gear);
    await page.getByTestId('gear-done').click();
    await expect(page.getByTestId('review-gear')).toContainText('1 off');
    expect(await rowIds(page)).toEqual(await deckItems(page));
    expect(await minutes(page)).toBe(await page.getByTestId('curate-meta').textContent());
    expect(JSON.stringify(await dbAll(page, 'gyms'))).toBe(gymsBefore);
  });

  test('a double tap on the Move sheet Done never starts the workout; a double tap on Start starts one @matrix', async ({ page }) => {
    only();
    await pastIntake(page);
    await openChest(page);
    await rows(page).first().getByTestId('review-handle').scrollIntoViewIfNeeded();
    await rows(page).first().getByTestId('review-handle').click();
    await expect(page.getByTestId('move-sheet')).toBeVisible();
    await doubleTap(page, page.getByTestId('move-done'));
    await page.waitForTimeout(600);
    await expect(page).toHaveURL(/#\/quick/);
    expect((await dbAll(page, 'sessions')).length).toBe(0);
    await waitOutCloseGuard(page);
    await doubleTap(page, start(page));
    await expect(page).toHaveURL(/#\/workout\//);
    await page.waitForTimeout(600);
    expect((await dbAll(page, 'sessions')).length).toBe(1);
  });

  test('with the list under the deck an up stroke is the page, never Remove; the Remove button removes', async ({ page }) => {
    // Dec 12 (orchestrator): a page that scrolls must scroll (this replaces Q5's "up still removes").
    only();
    await pastIntake(page);
    await openChest(page);
    const before = await rowIds(page);
    await expect(page.getByTestId('deck')).not.toHaveAttribute('data-up', /.*/);
    await touchStroke(page, card(page), 0, -300);
    await page.waitForTimeout(700);
    expect(await rowIds(page)).toEqual(before);
    await page.getByTestId('deck-remove').tap();
    await expect.poll(() => rowIds(page)).toEqual(before.slice(1));
  });

  test('largest text: the list, Start on screen while scrolling, the handle and Remove whole', async ({ page }) => {
    only();
    await pastIntake(page);
    await openChest(page);
    await largestText(page);
    await page.waitForTimeout(400);
    await scrollThrough(page);
    await shotIn(page, SHOTS, 'review-largest-text');
    const b = (await rows(page).first().getByTestId('review-remove').boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
  });

  test('every card decided: the same list is Ready to go, still with its tools', async ({ page }) => {
    only();
    await pastIntake(page);
    await openChest(page);
    const ids = await rowIds(page);
    for (let i = 0; i < ids.length; i++) {
      await page.getByTestId('deck-keep').click();
      await page.waitForTimeout(450);
    }
    await expect(page.getByTestId('ready-list')).toBeVisible();
    expect(await page.getByTestId('ready-list').getByTestId('review-row').evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise')))).toEqual(ids);
    await expect(page.getByTestId('review-add')).toBeVisible();
    await startOnScreen(page);
  });

  // Q5 known issue: a pair or circuit is marked on its rows ("Pair", "Circuit"), so two rows that move together say why; a single has no mark.
  test('the rows of a pair or circuit say so, singles say nothing @matrix', async ({ page }) => {
    only();
    await pastIntake(page);
    let found = false;
    for (const target of ['chest', 'push', 'full', 'best'] as const) {
      await page.goto('./#/quick?min=45');
      await waitForTargets(page);
      await pickTarget(page, target);
      await stillBox(card(page));
      await deckItems(page);
      const groups = await page.evaluate(() => (JSON.parse(sessionStorage.getItem('anygym.quickDeck')!) as { deck: { items: { group?: number }[] } }).deck.items.map((it) => it.group ?? null));
      const marks = await rows(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-block')));
      const size = (g: number | null) => groups.filter((x) => x !== null && x === g).length;
      expect(marks.map((m) => (m ? m.replace(/ \d+$/, '') : null))).toEqual(groups.map((g) => (g === null || size(g) < 2 ? null : size(g) >= 3 ? 'Circuit' : 'Pair')));
      const i = marks.findIndex((m) => m);
      if (i === -1) continue;
      found = true;
      await expect(rows(page).nth(i).getByTestId('review-block')).toHaveText(` · ${marks[i]}`);
      break;
    }
    expect(found, 'a target with a pair or circuit').toBe(true);
  });
});
