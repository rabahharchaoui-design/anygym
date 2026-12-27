// PLAN Q4 (SPEC 20.3, 13, 23.1): the Quick deck's three swipes, each with a button that does the same:
// right Keep, left Swap (the same movement pattern this gym has), up Remove (this workout only, nothing
// remembered, Undo). Hide ("Never show me this", remembered) stays: the hold and the info sheet. A vertical page
// scroll never removes a card, a diagonal drag picks one direction, a drag under the threshold comes
// back; a press at the left edge never moves a card, and the edge swipe back goes one step (the target
// rows, the builder's minutes) keeping what was picked. Reduce Motion: no flight, a fade.
// Dec 12 (orchestrator): a page that scrolls must scroll. Up removes only on a deck whose page shows
// whole (Your plan here, no review list under it); on a target deck (Chest, with Q5's list under the
// deck) a vertical drag scrolls the page, the hint names right and left only, and Remove is the button.
// iPhone 15, iPhone SE, the 320 floor and the 17 Pro Max (440 x 956), normal and largest text.
import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { largestTextExact as largestText } from './helpers/largeText';
import { sureDemo } from './helpers/demoOracle';
import { meterMinutes, openBuilder, pickMinutes } from './helpers/builder';
import { backToRows, card, dbAll, deckItems, pastIntake, pickTarget, usePlan, waitForTargets, type Target } from './helpers/quick';
import { doubleTapInPage, mouseFlick, stillBox, touchDragBy, touchStroke, touchStrokeFrom } from './helpers/touch';
import { watchErrors } from './workout-helpers';

const SHOTS = 'reports/monolith/q4';
const ON = ['iPhone 15', 'iPhone SE', '320 floor', 'iPhone 17 Pro Max'];
const only = () => test.skip(!ON.includes(test.info().project.name), 'iPhone 15, iPhone SE, the 320 floor and the 17 Pro Max');
/** A target deck (the review list under it, the page scrolls): right and left only. */
const HINT = 'Right keeps it, left swaps it.';
/** A deck whose page shows whole (Your plan): up removes too. */
const HINT_UP = 'Right keeps it, left swaps it, up removes it.';

type Read = { top: string | null; count: string | null; meta: string | null; items: string[] };

/** The deck as the person sees it: the top card, "2 of 5", the minutes line, the moves in order. */
async function read(page: Page): Promise<Read> {
  return { top: await card(page).getAttribute('data-exercise'), count: await page.getByTestId('deck-count').textContent(), meta: await page.getByTestId('curate-meta').textContent(), items: await deckItems(page) };
}

/** Waits until the deck has moved on from `before` (a card decided), then reads it. */
async function after(page: Page, before: Read): Promise<Read> {
  await expect.poll(async () => JSON.stringify(await read(page))).not.toBe(JSON.stringify(before));
  await stillBox(card(page));
  return read(page);
}

async function openChest(page: Page) {
  await page.goto('./#/quick?min=45');
  await waitForTargets(page);
  await pickTarget(page, 'chest');
  await stillBox(card(page));
}

/**
 * Dec 12: a deck where up removes: Your plan (a plan day, no review list under it), on a screen where
 * its page shows whole; skipped where even that page scrolls (there up is the page's, by the same rule).
 */
async function openUpDeck(page: Page) {
  await usePlan(page);
  await page.goto('./#/quick?min=45');
  await waitForTargets(page);
  await pickTarget(page, 'plan');
  await stillBox(card(page));
  test.skip((await page.getByTestId('deck').getAttribute('data-up')) === null, 'the plan deck page scrolls on this screen: up is the page there');
}

/** Nothing happened: the same card, count, minutes and moves a moment later. */
async function unchanged(page: Page, before: Read) {
  await page.waitForTimeout(700);
  await stillBox(card(page));
  expect(await read(page)).toEqual(before);
}

const swipes = { keep: (page: Page) => touchStroke(page, card(page), 260, 0), swap: (page: Page) => touchStroke(page, card(page), -260, 0), remove: (page: Page) => touchStroke(page, card(page), 0, -300) };
const buttonOf = { keep: 'deck-keep', swap: 'deck-swap', remove: 'deck-remove' } as const;

test.describe('Q4: the three swipes and their buttons', () => {
  for (const kind of ['keep', 'swap', 'remove'] as const) {
    test(`${kind}: the swipe and the ${kind} button give the same deck, minutes and moves @matrix`, async ({ page }) => {
      only();
      const errors = watchErrors(page);
      await pastIntake(page);
      // Up removes only where the page shows whole (Your plan); keep and swap on the target deck.
      const deck: Target = kind === 'remove' ? 'plan' : 'chest';
      if (kind === 'remove') await openUpDeck(page);
      else await openChest(page);
      const start = await read(page);
      expect(start.items.length).toBeGreaterThan(2);
      await swipes[kind](page);
      const bySwipe = await after(page, start);
      await backToRows(page);
      await pickTarget(page, deck);
      await stillBox(card(page));
      expect(await read(page)).toEqual(start);
      await page.getByTestId(buttonOf[kind]).tap();
      const byButton = await after(page, start);
      expect(byButton).toEqual(bySwipe);
      if (kind === 'keep') {
        expect(bySwipe.items).toEqual(start.items);
        expect(bySwipe.count).toBe(`2 of ${start.items.length}`);
      }
      if (kind === 'swap') {
        // The same slot, another move; a swapped in move has a sure demo or says so in plain words.
        expect(bySwipe.items.length).toBe(start.items.length);
        expect(bySwipe.top).not.toBe(start.top);
        if (sureDemo(bySwipe.top!)) await expect(card(page).getByTestId('deck-demo')).toBeVisible();
        else await expect(card(page)).toContainText('No demo for this one yet');
      }
      if (kind === 'remove') {
        expect(bySwipe.items).toEqual(start.items.filter((id) => id !== start.top));
        expect(bySwipe.count).toBe(`1 of ${start.items.length - 1}`);
        expect(bySwipe.meta).not.toBe(start.meta);
      }
      expect(errors).toEqual([]);
    });
  }

  test('up removes from this workout only: Undo brings it back, nothing is remembered @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await openUpDeck(page);
    await expect(page.getByTestId('deck-hint')).toHaveText(HINT_UP);
    const start = await read(page);
    const name = await card(page).getByTestId('deck-name').textContent();
    await swipes.remove(page);
    await after(page, start);
    await expect(page.getByTestId('deck-hint')).toContainText(`${name} removed`);
    // Undo: the card, its place and the minutes are back.
    await page.getByTestId('deck-hint').getByRole('button', { name: 'Undo' }).tap();
    await expect.poll(async () => JSON.stringify(await read(page))).toBe(JSON.stringify(start));
    // Removed again, then the deck opened again, now and after a reload: it is there (nothing ranked lower, nothing hidden).
    await page.getByTestId('deck-remove').tap();
    await after(page, start);
    const profile = (await dbAll<{ dislikes?: { never?: string[]; lefts?: Record<string, unknown> } }>(page, 'profile'))[0];
    expect(profile?.dislikes?.never ?? []).not.toContain(start.top);
    expect(Object.keys(profile?.dislikes?.lefts ?? {})).not.toContain(start.top);
    await backToRows(page);
    await pickTarget(page, 'plan');
    expect((await read(page)).items).toEqual(start.items);
    await backToRows(page);
    await page.reload();
    await waitForTargets(page);
    await pickTarget(page, 'plan');
    expect((await read(page)).items).toEqual(start.items);
    expect(errors).toEqual([]);
  });

  test('the workout keeps its last move: Remove says so and up gives way; a removed last card ends the deck with Undo @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await openChest(page);
    const start = await read(page);
    // Kept up to the last card, then removed: Ready to go with the rest, and Undo there.
    for (let i = 1; i < start.items.length; i++) {
      const b = await read(page);
      await page.getByTestId('deck-keep').tap();
      await after(page, b);
    }
    await page.getByTestId('deck-remove').tap();
    await expect(page.getByTestId('ready-list')).toBeVisible();
    await expect(page.getByTestId('ready-sets')).toHaveCount(start.items.length - 1);
    await page.getByRole('button', { name: 'Undo' }).tap();
    await expect(card(page)).toHaveAttribute('data-exercise', start.items[start.items.length - 1]!);
    // From the first card again, every move but one removed.
    await backToRows(page);
    await pickTarget(page, 'chest');
    for (let i = 1; i < start.items.length; i++) {
      const b = await read(page);
      await page.getByTestId('deck-remove').tap();
      await after(page, b);
    }
    const one = await read(page);
    expect(one.items).toHaveLength(1);
    await page.getByTestId('deck-remove').tap();
    await expect(page.getByTestId('remove-label')).toHaveText('Last one stays');
    await expect(page.getByTestId('deck-remove')).toHaveAccessibleName('Last one stays');
    await swipes.remove(page);
    await unchanged(page, one);
    // Start still starts it.
    await expect(page.getByTestId('quick-start').getByRole('button')).toBeEnabled();
    expect(errors).toEqual([]);
  });

  test('every button has a clear name and is at least 44 pt; Hide is in the info sheet, with Undo @matrix', async ({ page }) => {
    only();
    await pastIntake(page);
    await openChest(page);
    const sized = async (name: string) => {
      const b = page.getByRole('button', { name, exact: true });
      await expect(b).toBeVisible();
      const box = (await b.boundingBox())!;
      expect(box.height, name).toBeGreaterThanOrEqual(44);
      expect(box.width, name).toBeGreaterThanOrEqual(44);
    };
    for (const name of ['Swap', 'Remove from this workout', 'Keep']) await sized(name);
    // Hide (remembered, unlike Remove) is the info sheet's last button, with Undo (the hold still hides too).
    const top = await card(page).getAttribute('data-exercise');
    const name = (await card(page).getByTestId('deck-name').textContent())!;
    await card(page).getByTestId('deck-info').tap();
    await sized('Never show me this');
    await page.getByRole('button', { name: 'Never show me this', exact: true }).tap();
    await expect(page.getByTestId('fact-sheet')).toHaveCount(0);
    await expect(page.getByTestId('deck-hint')).toContainText(`${name} hidden`);
    await expect.poll(async () => (await dbAll<{ dislikes?: { never?: string[] } }>(page, 'profile'))[0]?.dislikes?.never ?? []).toContain(top);
    await page.getByTestId('deck-hint').getByRole('button', { name: 'Undo' }).tap();
    await expect(card(page)).toHaveAttribute('data-exercise', top!);
  });

  test('a double tap on a button acts once @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await openChest(page);
    const start = await read(page);
    await doubleTapInPage(page, page.getByTestId('deck-remove'));
    const once = await after(page, start);
    await page.waitForTimeout(700);
    expect((await read(page)).items).toHaveLength(start.items.length - 1);
    expect(once.items).toHaveLength(start.items.length - 1);
    await doubleTapInPage(page, page.getByTestId('deck-keep'));
    await after(page, once);
    await page.waitForTimeout(700);
    await expect(page.getByTestId('deck-count')).toHaveText(`2 of ${start.items.length - 1}`);
    expect(errors).toEqual([]);
  });
});

test.describe('Q4: what is not a swipe', () => {
  test('a drag under the threshold comes back; down never removes; a diagonal drag picks one direction @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await openUpDeck(page);
    const start = await read(page);
    await touchDragBy(page, card(page), 0, -40);
    await unchanged(page, start);
    await touchDragBy(page, card(page), 50, 0);
    await unchanged(page, start);
    await touchStroke(page, card(page), 0, 300);
    await unchanged(page, start);
    // Mostly right with some lift: kept, nothing removed.
    await touchStroke(page, card(page), 260, -120);
    const kept = await after(page, start);
    expect(kept.items).toEqual(start.items);
    expect(kept.count).toBe(`2 of ${start.items.length}`);
    // Mostly up with some sideways lean: removed, nothing kept or swapped.
    await touchStroke(page, card(page), 90, -300);
    const removed = await after(page, kept);
    expect(removed.items).toEqual(start.items.filter((id) => id !== kept.top));
    expect(errors).toEqual([]);
  });

  test('on a target deck a flick up on the photo scrolls to the review list and removes nothing @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await openChest(page);
    // The page scrolls (the review list is under the deck), so the card keeps pan-y: no up swipe.
    await expect(page.getByTestId('deck')).not.toHaveAttribute('data-up', /.*/);
    await expect(page.getByTestId('deck-hint')).toHaveText(HINT);
    const start = await read(page);
    const scroller = page.locator('[data-stage="deck"]');
    expect(await scroller.evaluate((s) => s.scrollTop)).toBe(0);
    // The card lets the browser pan the page vertically (pan-y, never none), and an up stroke on it is
    // not the deck's: nothing removed, the same card.
    await expect(card(page)).toHaveCSS('touch-action', 'pan-y');
    await touchStroke(page, card(page), 0, -300);
    await unchanged(page, start);
    // Synthetic touches cannot drive WebKit's native pan (and mobile WebKit has no wheel here), so the
    // pan is shown by what the browser needs for it: pan-y on the card (above) and a page that scrolls
    // on down to the review list from where the card is.
    await scroller.evaluate((s) => s.scrollBy(0, 600));
    await expect.poll(() => scroller.evaluate((s) => s.scrollTop)).toBeGreaterThan(0);
    await expect(page.getByTestId('review-list')).toBeInViewport();
    expect(await read(page)).toEqual(start);
    // Remove is the button.
    await page.getByTestId('deck-remove').scrollIntoViewIfNeeded();
    await page.getByTestId('deck-remove').tap();
    const removed = await after(page, start);
    expect(removed.items).toEqual(start.items.filter((id) => id !== start.top));
    expect(errors).toEqual([]);
  });

  test('a press at the left edge never moves a card; the edge swipe back goes to the target rows, the time kept @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await openChest(page);
    const start = await read(page);
    // On the card itself, inside the dead zone (under the shell's edge strip on most phones).
    await touchStrokeFrom(page, card(page), 21, 260);
    await unchanged(page, start);
    const box = await stillBox(card(page));
    await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
    await mouseFlick(page, 10, box.y + box.height / 2, 260, 0, 8);
    await waitForTargets(page);
    await expect(page).toHaveURL(/#\/quick\?min=45$/);
    await expect(page.locator('[data-stage="choose"] [data-testid="min-45"]')).toHaveAttribute('aria-pressed', 'true');
    // The same deck opens again.
    await pickTarget(page, 'chest');
    expect((await read(page)).items).toEqual(start.items);
    expect(errors).toEqual([]);
  });

  test('the edge swipe back in the swipe builder goes to the minutes and keeps the picks @matrix', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await openBuilder(page, 30);
    await pickMinutes(page, 30);
    await page.getByTestId('builder-add').tap();
    await expect.poll(() => meterMinutes(page)).toBeGreaterThan(0);
    const minutes = await meterMinutes(page);
    await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
    await mouseFlick(page, 10, 400, 260, 0, 8);
    await expect(page.getByTestId('builder-time')).toBeVisible();
    // The same minutes again: what was added is still there.
    await pickMinutes(page, 30);
    await expect.poll(() => meterMinutes(page)).toBe(minutes);
    // Back from the deck, then from the minutes: the choose screen (Quick), never Today.
    await mouseFlick(page, 10, 400, 260, 0, 8);
    await expect(page.getByTestId('builder-time')).toBeVisible();
    await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
    await mouseFlick(page, 10, 400, 260, 0, 8);
    await waitForTargets(page);
    await expect(page).toHaveURL(/#\/quick/);
    expect(errors).toEqual([]);
  });
});

test.describe('Q4: Reduce Motion', () => {
  /** A Remove, read on the card: with Reduce Motion it never moves (a fade), and the deck still moves on. */
  async function removeWithoutFlight(page: Page) {
    const start = await read(page);
    await page.evaluate(() => {
      const w = window as unknown as { __moved?: boolean };
      w.__moved = false;
      const el = document.querySelector<HTMLElement>('[data-testid="deck-card"]')!;
      new MutationObserver(() => {
        if (/translate3d\(0px, -[1-9]|translate3d\(0, ?-[1-9]/.test(el.style.transform)) w.__moved = true;
      }).observe(el, { attributes: true, attributeFilter: ['style'] });
    });
    await page.getByTestId('deck-remove').tap();
    const next = await after(page, start);
    expect(await page.evaluate(() => (window as unknown as { __moved?: boolean }).__moved)).toBe(false);
    expect(next.items).toHaveLength(start.items.length - 1);
    return next;
  }

  test('set before load: the card fades, never flies; the up swipe still removes @matrix', async ({ page }) => {
    only();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await pastIntake(page);
    await openUpDeck(page);
    const next = await removeWithoutFlight(page);
    await swipes.remove(page);
    const again = await after(page, next);
    expect(again.items).toHaveLength(next.items.length - 1);
  });

  test('turned on while the deck is open: the next Remove fades', async ({ page }) => {
    only();
    await pastIntake(page);
    await openChest(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(300);
    await removeWithoutFlight(page);
  });
});

test.describe('Q4: the deck holds', () => {
  for (const large of [false, true]) {
    const size = large ? 'largest text' : 'normal text';
    test(`the three buttons and the hint, whole at every size (${size}) @matrix`, async ({ page }) => {
      only();
      await pastIntake(page);
      await openChest(page);
      if (large) await largestText(page);
      await page.waitForTimeout(400);
      await expect(page.getByTestId('deck-hint')).toHaveText(HINT);
      const r = await page.evaluate(() => {
        const hint = document.querySelector<HTMLElement>('[data-testid="deck-hint"]')!;
        const range = document.createRange();
        range.selectNodeContents(hint);
        const lines = new Set(Array.from(range.getClientRects()).filter((q) => q.width > 0).map((q) => Math.round(q.top))).size;
        // Wrapped only between words: every word on one line.
        const words: string[] = [];
        const text = hint.firstChild as Text;
        let at = 0;
        for (const w of text.data.split(' ')) {
          const wr = document.createRange();
          wr.setStart(text, at);
          wr.setEnd(text, at + w.length);
          if (new Set(Array.from(wr.getClientRects()).filter((q) => q.width > 0).map((q) => Math.round(q.top))).size > 1) words.push(w);
          at += w.length + 1;
        }
        const width = document.documentElement.clientWidth;
        const buttons = ['deck-swap', 'deck-remove', 'deck-keep'].map((id) => {
          const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
          const b = el.getBoundingClientRect();
          // An icon is whole or not drawn (never squeezed to a dot).
          const icon = el.querySelector('svg')?.getBoundingClientRect();
          const squeezed = !!icon && icon.width > 0 && icon.width < 16;
          return { id, w: b.width, h: b.height, inside: b.left >= -0.5 && b.right <= width + 0.5, cut: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 || squeezed };
        });
        return { lines, words, buttons, sideways: document.documentElement.scrollWidth > width + 1 };
      });
      expect(r.words, 'no word broken across lines').toEqual([]);
      if (!large) expect(r.lines, 'the hint on one line').toBeLessThanOrEqual(test.info().project.name === '320 floor' || test.info().project.name === 'iPhone SE' ? 2 : 1);
      for (const b of r.buttons) {
        expect(b.w, b.id).toBeGreaterThanOrEqual(44);
        expect(b.h, b.id).toBeGreaterThanOrEqual(44);
        expect(b.inside, `${b.id} on screen`).toBe(true);
        expect(b.cut, `${b.id} whole`).toBe(false);
      }
      expect(r.sideways).toBe(false);
      await shotIn(page, SHOTS, `deck${large ? '-largest' : ''}`);
    });
  }

  test('mid drag right, left and up (iPhone 15)', async ({ page }) => {
    test.skip(test.info().project.name !== 'iPhone 15', 'the 15 Pro size');
    await pastIntake(page);
    await openUpDeck(page);
    for (const [name, dx, dy] of [['right', 110, 0], ['left', -110, 0], ['up', 0, -120]] as const) {
      const box = await stillBox(card(page));
      const x = box.x + box.width / 2;
      const y = box.y + box.height * 0.45;
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let i = 1; i <= 12; i++) {
        await page.mouse.move(x + (dx * i) / 12, y + (dy * i) / 12);
        await page.waitForTimeout(16);
      }
      await page.waitForTimeout(150);
      await shotIn(page, SHOTS, `mid-drag-${name}`);
      // Let go at the same spot, under its threshold: the card comes back.
      await page.mouse.move(x, y, { steps: 6 });
      await page.mouse.up();
      await page.waitForTimeout(500);
    }
  });
});
