import { expect, type Page } from '../fixtures';
import { card, waitForTargets } from './quick';

// PLAN Q8: Quick's swipe builder ("Pick exercises myself"), the one place that knows its test ids.

export const meter = (page: Page) => page.getByTestId('builder-meter');

/** The minutes on the meter (the hook's estimate of what is kept). */
export const meterMinutes = async (page: Page) => Number(await meter(page).getAttribute('data-minutes'));

/** The regions the coverage map lights, space separated ('' with nothing kept). */
export const mapLit = (page: Page) => page.getByTestId('builder-map').getAttribute('data-lit');

/** The exercise on the top card. */
export const topId = (page: Page) => card(page).getAttribute('data-exercise');

/** Quick's choose screen at `min`, then Pick exercises myself: the builder's first step (how long?). */
export async function openBuilder(page: Page, min = 30) {
  await page.goto(`./#/quick?min=${min}`);
  await waitForTargets(page);
  await page.waitForFunction(() => !document.documentElement.dataset.nav);
  await page.getByTestId('pick-myself').scrollIntoViewIfNeeded();
  await page.getByTestId('pick-myself').tap();
  await expect(page.getByTestId('builder-time')).toBeVisible();
}

/** From the first step: a minutes chip, and the deck's first card is up. */
export async function pickMinutes(page: Page, min: 15 | 30 | 45 | 60) {
  await page.getByTestId(`min-${min}`).tap();
  await expect(page.getByTestId('builder-deck')).toBeVisible();
  await expect(card(page)).toBeVisible();
}

/** A card that has finished arriving: the next answer goes to it. */
export async function settled(page: Page) {
  await page.waitForTimeout(450);
}

/**
 * A pointer drag on the top card that starts `x` px from the screen's left edge (dispatched on the card
 * itself, as a finger at the very edge of a card that reaches it would be), `dx` px to the right.
 */
export async function dragFromX(page: Page, x: number, dx: number) {
  await card(page).evaluate(
    async (el, [x0, d]) => {
      // A made up pointer has no capture to take (the browser would throw); a real finger's does.
      (el as HTMLElement).setPointerCapture = () => {};
      const box = el.getBoundingClientRect();
      const y = box.top + box.height * 0.45;
      const fire = (type: string, px: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 41, pointerType: 'touch', isPrimary: true, clientX: px, clientY: y, buttons: type === 'pointerup' ? 0 : 1, button: 0 }));
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      fire('pointerdown', x0);
      for (let i = 1; i <= 12; i++) {
        await wait(16);
        fire('pointermove', x0 + (d * i) / 12);
      }
      fire('pointerup', x0 + d);
    },
    [x, dx] as const,
  );
}
