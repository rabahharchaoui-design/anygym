// Real touch events for the swipe deck (PLAN 3.5v). WebKit has no CDP, and Playwright's touchscreen
// only taps, so a finger's drag is built from the page's own Touch and TouchEvent objects: a
// touchstart on the element under the finger, touchmoves at a finger's pace, then a touchend. No
// mouse or pointer events are sent: only the touch stream moves the card.
import { expect, type Locator, type Page } from '../fixtures';
import { GUARD_MS } from '../../src/lib/tapGuard';
export { SAME_SPOT_PX } from '../../src/lib/tapGuard';

/** PLAN Q4: `dy` moves the finger up (negative) or down too; left out, it stays 1 px below its start, as before. `onTarget`: the touch goes to the target even if something covers that point (the deck's own edge dead zone, under the shell's edge strip). */
type Path = { x: number; y: number; dx: number; dy?: number; steps: number; stepMs: number; holdMs: number; restMs?: number; onTarget?: boolean };
const MARK = 'data-touch-target';

/** Where the finger is at move `i` of the path. */
const yAt = (p: Path, i: number) => (p.dy === undefined ? p.y + 1 : p.y + (p.dy * i) / Math.max(1, p.steps));

// Chromium (the Android phones) takes real input through CDP: the browser itself makes the touch
// stream, the pointer events, touch-action and pointercancel, as Android Chrome does.
export async function cdpGesture(page: Page, p: Path) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 7 }] });
  try {
    if (p.steps > 0 && p.stepMs < 20) {
      // A flick is quicker than the browser's frame rate (a headless frame can take 50 ms or more, and
      // each touch waits for the page to answer the one before): all of it is sent at once, so the page
      // sees it as one quick stroke, as a real finger's is.
      const all = [send('touchStart', p.x, p.y)];
      for (let i = 1; i <= p.steps; i++) all.push(send('touchMove', p.x + (p.dx * i) / p.steps, yAt(p, i)));
      if (p.restMs) {
        // The finger rests before it lifts: only its moves are one quick stroke.
        await Promise.all(all);
        await page.waitForTimeout(p.restMs);
        all.length = 0;
      }
      all.push(send('touchEnd', p.x + p.dx, yAt(p, p.steps)));
      await Promise.all(all);
      return;
    }
    await send('touchStart', p.x, p.y);
    if (p.holdMs) await page.waitForTimeout(p.holdMs);
    for (let i = 1; i <= p.steps; i++) {
      await page.waitForTimeout(p.stepMs);
      await send('touchMove', p.x + (p.dx * i) / p.steps, yAt(p, i));
    }
    if (p.restMs) await page.waitForTimeout(p.restMs);
    await send('touchEnd', p.x + p.dx, yAt(p, p.steps));
  } finally {
    await cdp.detach();
  }
}

async function gesture(page: Page, target: Locator, path: Path) {
  await target.evaluate((el, mark) => el.setAttribute(mark, ''), MARK);
  if (page.context().browser()?.browserType().name() === 'chromium') {
    // The finger lands on whatever is really there: something covering the card fails the test.
    const hit = await page.evaluate(([x, y, mark, any]) => {
      const el = document.elementFromPoint(x as number, y as number);
      const mine = document.querySelector(`[${mark}]`);
      mine?.removeAttribute(mark as string);
      return any || (!!el && !!mine?.contains(el)) ? '' : `${el?.tagName} ${el?.className}`;
    }, [path.x, path.y, MARK, !!path.onTarget] as const);
    if (hit) throw new Error(`the finger is not on the card: ${hit}`);
    return cdpGesture(page, path);
  }
  await page.evaluate(async ([p, mark]) => {
    // The finger lands on whatever is really there: something covering the card fails the test.
    const hitEl = document.elementFromPoint(p.x, p.y);
    const mine = document.querySelector(`[${mark}]`);
    mine?.removeAttribute(mark);
    const el = p.onTarget && mine ? (mine.contains(hitEl) ? hitEl! : mine) : hitEl;
    if (!el || !mine?.contains(el)) throw new Error(`the finger is not on the card: ${el?.tagName} ${el?.className}`);
    // WebKit builds a Touch only through document.createTouch (its Touch constructor is closed).
    type Legacy = { createTouch(view: Window, target: EventTarget, id: number, pageX: number, pageY: number, screenX: number, screenY: number): Touch; createTouchList(...touches: Touch[]): TouchList };
    const doc = document as unknown as Legacy;
    const touch = (x: number, y: number) => doc.createTouch(window, el, 7, x + scrollX, y + scrollY, x, y);
    const fire = (type: string, t: Touch, down: boolean) => {
      const live = down ? doc.createTouchList(t) : doc.createTouchList();
      el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: live as unknown as Touch[], targetTouches: live as unknown as Touch[], changedTouches: doc.createTouchList(t) as unknown as Touch[] }));
    };
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    fire('touchstart', touch(p.x, p.y), true);
    if (p.holdMs) await wait(p.holdMs);
    const yAt = (i: number) => (p.dy === undefined ? p.y + 1 : p.y + (p.dy * i) / Math.max(1, p.steps));
    for (let i = 1; i <= p.steps; i++) {
      await wait(p.stepMs);
      fire('touchmove', touch(p.x + (p.dx * i) / p.steps, yAt(i)), true);
    }
    fire('touchend', touch(p.x + p.dx, yAt(p.steps)), false);
  }, [path, MARK] as const);
}

/** The box of a card that has stopped moving: one still springing in is not where a finger would land. */
export async function stillBox(target: Locator) {
  await expect(target).toBeVisible();
  // Three looks 150 ms apart that agree: a spring that has not yet had its first frame (a headless frame can
  // take 100 ms) looks still for one look, not for three.
  // A card being swapped for the next one (a deck after a flick) has no box for a moment: that look
  // is not still either, so it never counts (and never crashes the look).
  type Box = { x: number; y: number; width: number; height: number };
  const look = async () => {
    await target.page().waitForTimeout(150);
    return target.boundingBox();
  };
  const same = (a: Box | null, b: Box | null) => !!a && !!b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
  let box: Box | null = await target.boundingBox();
  let agreed = 0;
  await expect
    .poll(async () => {
      const next = await look();
      agreed = same(next, box) ? agreed + 1 : 0;
      box = next;
      return agreed;
    })
    .toBeGreaterThanOrEqual(2);
  return box!;
}

async function middle(target: Locator) {
  const box = await stillBox(target);
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height * 0.35) };
}

/** A finger's flick across the card: `dx` px (right is positive) in a few quick touchmoves. */
export async function touchFlick(page: Page, target: Locator, dx: number) {
  await gesture(page, target, { ...(await middle(target)), dx, steps: 4, stepMs: 12, holdMs: 0 });
}

/** A slow drag of `dx` px (about 25 px a step every 30 ms): distance decides, not speed. */
export async function touchDrag(page: Page, target: Locator, dx: number) {
  await gesture(page, target, { ...(await middle(target)), dx, steps: Math.max(4, Math.round(Math.abs(dx) / 8)), stepMs: 30, holdMs: 0 });
}

/** PLAN Q4: a finger's quick stroke on the card by dx and dy px (up is negative), in a few quick touchmoves. */
export async function touchStroke(page: Page, target: Locator, dx: number, dy: number) {
  await gesture(page, target, { ...(await middle(target)), dx, dy, steps: 4, stepMs: 12, holdMs: 0 });
}

/** PLAN Q4: a slow drag by dx and dy px (about 8 px a step every 30 ms): distance decides, not speed. */
export async function touchDragBy(page: Page, target: Locator, dx: number, dy: number) {
  await gesture(page, target, { ...(await middle(target)), dx, dy, steps: Math.max(4, Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / 8)), stepMs: 30, holdMs: 0 });
}

/**
 * PLAN Q4: a finger that lands on the card at screen x `x` (its middle height) and strokes by dx: the
 * touches go to the card itself even where the shell's edge strip covers that point, so the deck's own
 * edge dead zone is what is tested.
 */
export async function touchStrokeFrom(page: Page, target: Locator, x: number, dx: number) {
  const { y } = await middle(target);
  await gesture(page, target, { x, y, dx, steps: 4, stepMs: 12, holdMs: 0, onTarget: true });
}

/** A finger held still on the card. */
export async function touchHold(page: Page, target: Locator, ms = 750) {
  await gesture(page, target, { ...(await middle(target)), dx: 0, steps: 0, stepMs: 0, holdMs: ms });
}

/**
 * A quick mouse stroke from (x, y) by dx, dy in `steps` moves, then released. On Chromium it goes
 * through CDP in one go: page.mouse waits for the page to answer each move, and a headless frame can
 * take 50 ms or more, so a "flick" would arrive as a slow drag. WebKit keeps page.mouse.
 */
export async function mouseFlick(page: Page, x: number, y: number, dx: number, dy: number, steps: number) {
  if (page.context().browser()?.browserType().name() !== 'chromium') {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps });
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', px: number, py: number, down = true) =>
    cdp.send('Input.dispatchMouseEvent', { type, x: px, y: py, button: down ? 'left' : 'none', buttons: down && type !== 'mouseReleased' ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 });
  try {
    await send('mouseMoved', x, y, false);
    await send('mousePressed', x, y);
    // The first move alone, answered: the card takes hold of the pointer (as it does of a finger) and
    // keeps it outside its own edges. The rest goes in one go (Chromium folds those moves into one).
    const first = steps > 1 ? Math.sign(dx) * Math.min(Math.abs(dx), 14) : dx;
    await send('mouseMoved', x + first, y + dy / steps);
    const rest = [];
    for (let i = 2; i <= steps; i++) rest.push(send('mouseMoved', x + (dx * i) / steps, y + (dy * i) / steps));
    await Promise.all(rest);
    await send('mouseReleased', x + dx, y + dy);
  } finally {
    await cdp.detach();
  }
}

/**
 * The longest a double tap's two touches are apart, by the page's own event times (SPEC 13.3: the app's
 * TAP_GUARD_MS and the close guard). Two touches further apart are two taps, and the app rightly treats
 * them so: a test whose harness delivered them that late repeats the attempt instead of judging the app.
 */
export const DOUBLE_TAP_MS = 350;
/** How far from the tap that closed a sheet the close guard still drops a tap on a control that commits (SPEC 13.3). */
export { GUARD_PX } from '../../src/lib/tapGuard';

/** Starts counting finger downs on the page (their event times), for touchGap. */
export const watchTouches = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __downs?: number[]; __downsOn?: boolean };
    w.__downs = [];
    if (!w.__downsOn) {
      w.__downsOn = true;
      window.addEventListener('pointerdown', (e) => w.__downs!.push(e.timeStamp), { capture: true, passive: true });
    }
  });

/** The time between the last two finger downs since watchTouches, by the page's event times (Infinity if fewer). */
export const touchGap = (page: Page) =>
  page.evaluate(() => {
    const d = (window as unknown as { __downs?: number[] }).__downs ?? [];
    return d.length >= 2 ? d[d.length - 1]! - d[d.length - 2]! : Infinity;
  });

/**
 * A human double tap on one spot: two touches `gap` ms apart at the control's middle (SPEC 13.3).
 * Resolves to the time between the two downs as the page saw them (see DOUBLE_TAP_MS).
 */
export async function doubleTap(page: Page, l: Locator, gap = 60): Promise<number> {
  await l.tap({ trial: true }); // visible, stable and hit-testable first
  const box = (await l.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await watchTouches(page);
  if (page.context().browser()?.browserType().name() === 'chromium') {
    // Chromium (the Android phones): the two touches go in one go with their own times `gap` ms apart,
    // as a phone's touch screen stamps them. Sent one by one, each waits for a busy page to answer
    // the one before, and under load the second arrived 800 ms after the first (M17f): two taps.
    const cdp = await page.context().newCDPSession(page);
    const t0 = Date.now() / 1000;
    const send = (type: 'touchStart' | 'touchEnd', at: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 3 }], timestamp: at });
    try {
      await Promise.all([send('touchStart', t0), send('touchEnd', t0 + 0.03), send('touchStart', t0 + (gap + 30) / 1000), send('touchEnd', t0 + (gap + 60) / 1000)]);
    } finally {
      await cdp.detach();
    }
  } else {
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(gap);
    await page.touchscreen.tap(x, y);
  }
  return touchGap(page);
}

/**
 * The same double tap where the page itself makes both taps in WebKit, `gap` ms apart on its own clock:
 * Playwright's WebKit sends each touch as its own round trip, and on a busy machine the second lands after
 * the guard window (two taps). For a test of the guard itself. Resolves to the gap the page saw: a gap close
 * to the guard can still come late on a busy machine (use it in asDoubleTap).
 */
export async function pageDoubleTap(page: Page, l: Locator, gap = 60): Promise<number> {
  return doubleTapTimed(page, l, gap);
}

/** pageDoubleTap that fails, naming the gap, if even the page could not keep the two inside DOUBLE_TAP_MS. */
export async function doubleTapInPage(page: Page, l: Locator, gap = 60): Promise<number> {
  const seen = await doubleTapTimed(page, l, gap);
  expect(seen, 'the two taps are one double tap by the page clock').toBeLessThanOrEqual(DOUBLE_TAP_MS);
  return seen;
}

/** doubleTapInPage without its check on the gap, for asDoubleTap. `spot` (WebKit): this screen point, not the middle of `l`. */
export async function doubleTapTimed(page: Page, l: Locator, gap = 60, spot?: { x: number; y: number }): Promise<number> {
  let seen: number;
  if (page.context().browser()?.browserType().name() === 'chromium') seen = await doubleTap(page, l, gap);
  else {
    if (!spot) await l.tap({ trial: true });
    await watchTouches(page);
    await l.evaluate(async (el, { ms, spot }) => {
      const r = el.getBoundingClientRect();
      const { x, y } = spot ?? { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      const tap = () => {
        // Whatever lies at that point then, as for a finger.
        const at = document.elementFromPoint(x, y);
        const point = { bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, detail: 1 };
        const finger = { ...point, pointerId: 9, pointerType: 'touch', isPrimary: true };
        at?.dispatchEvent(new PointerEvent('pointerdown', { ...finger, buttons: 1 }));
        at?.dispatchEvent(new PointerEvent('pointerup', finger));
        at?.dispatchEvent(new MouseEvent('click', point));
      };
      tap();
      await new Promise((done) => setTimeout(done, ms));
      tap();
    }, { ms: gap, spot });
    seen = await touchGap(page);
  }
  return seen;
}

/**
 * Runs `attempt` (which double taps and returns the gap the page saw) until the two touches landed
 * within DOUBLE_TAP_MS, at most `tries` times. `again` puts the screen back for another try after a
 * slow one (the app saw two separate taps then, and did what two taps do). Fails, naming the gaps, if
 * the harness never managed a double tap.
 */
export async function asDoubleTap(attempt: () => Promise<number>, again: () => Promise<void> = async () => {}, tries = 5) {
  const gaps: number[] = [];
  for (let i = 0; i < tries; i++) {
    const g = await attempt();
    gaps.push(Math.round(g));
    if (g <= DOUBLE_TAP_MS) return g;
    await again();
  }
  throw new Error(`the harness never delivered the two touches within ${DOUBLE_TAP_MS} ms (page times: ${gaps.join(', ')} ms)`);
}

/**
 * After a sheet or dialog closes under a tap, a tap near that spot is the second half of a double tap
 * and the app swallows it for GUARD_MS + 120 ms from the closing tap's finger down (ui/sheetStack).
 * A real person's next deliberate tap comes later than that; a test taps at once, so it waits it out.
 */
export async function waitOutCloseGuard(page: Page) {
  await page.waitForTimeout(GUARD_MS + 150);
}
