// Fingers for the buttons that tap and hold (src/hooks/usePressHold.ts): tests/plate-slide.spec.ts, tests/stepper-slide.spec.ts.
import type { Locator, Page } from '../fixtures';
import { touchSwipe } from './touchSwipe';

/** The mouse, held to what it pressed as a touch is: the browser's own moves and its own click. */
export const captureMouse = (page: Page) =>
  page.evaluate(() => window.addEventListener('pointerdown', (e) => e.pointerType === 'mouse' && (e.target as Element).setPointerCapture(e.pointerId), true));

/** From (x, y) through each step, then the lift. The mouse must be captured (captureMouse). */
export async function mouseDrag(page: Page, x: number, y: number, ...stops: Array<[dx: number, dy: number]>) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (const [dx, dy] of stops) await page.mouse.move(x + dx, y + dy, { steps: 3 });
  await page.mouse.up();
}

/** A tap whose finger moves `dx` on the way: Chromium's real touch, elsewhere the captured mouse (WebKit's touch input cannot move).
 * As few and as quick steps as can be: on a busy machine a slow one would last as long as a hold, and be one. */
export async function wobbleTap(page: Page, x: number, y: number, dx: number) {
  if (page.context().browser()?.browserType().name() === 'chromium') return touchSwipe(page, { x, y, dx, dy: 0, steps: 3, stepMs: 12 });
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y);
  await page.mouse.up();
}

/** What a second finger, resting on `target`, sends it: its own pointer id, `dx` from the middle. */
export const otherFinger = (target: Locator, type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', dx = 0) =>
  target.evaluate(
    (el, p) => {
      const r = el.getBoundingClientRect();
      const lifted = p.type === 'pointerup' || p.type === 'pointercancel';
      el.dispatchEvent(new PointerEvent(p.type, { bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: 'touch', clientX: r.left + r.width / 2 + p.dx, clientY: r.top + r.height / 2, button: p.type === 'pointermove' ? -1 : 0, buttons: lifted ? 0 : 1 }));
    },
    { type, dx },
  );
