import type { Page } from '../fixtures';

// Dragging a row of Quick's review list the way a person does (PLAN Q5): hold a row's handle, wait until
// the row follows the finger, move at a steady pace until it has passed `places` neighbours, let the
// list come to rest, then let go. A row is always named by its exercise id: "the last row" is another
// row once a drag has moved it.
//
// WebKit on a computer sends a mouse pointermove of its own when the layout changes under the mouse, at the
// place of the test's last tap. Motion follows any pointer once a drag is on, so that one event threw the
// row about 90 px up, past a second row. A phone has no mouse: while the finger is down, only its own moves count.

const rows = (page: Page) => page.getByTestId('review-row');
const rowOf = (page: Page, id: string) => page.locator(`[data-testid="review-row"][data-exercise="${id}"]`);

/** The exercise ids in the order the list shows them. */
export const reviewIds = (page: Page) => rows(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise')!));

/**
 * Resolves once every row has stood still for three frames and no animation runs in the list. Motion's
 * layout springs can run outside the Web Animations API, so the positions are checked too.
 */
export async function reviewAtRest(page: Page) {
  await rows(page).first().evaluate(async (row) => {
    const list = row.parentElement!;
    let previous = '';
    let still = 0;
    for (let frame = 0; frame < 180 && still < 3; frame++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const positions = [...list.children].map((el) => { const r = el.getBoundingClientRect(); return `${r.x},${r.y},${r.width},${r.height}`; }).join(';');
      const animating = list.getAnimations({ subtree: true }).some((a) => a.playState === 'running');
      still = positions === previous && !animating ? still + 1 : 0;
      previous = positions;
    }
    if (still < 3) throw new Error('the review rows did not come to rest');
  });
}

/**
 * Drags the row of exercise `id` up past `places` neighbours and lets go once the list is at rest.
 * `whileHeld` runs with the finger still down (a screenshot of the lifted row).
 */
export async function dragRowUp(page: Page, id: string, places = 1, whileHeld?: () => Promise<void>) {
  const handle = rowOf(page, id).getByTestId('review-handle');
  await handle.scrollIntoViewIfNeeded();
  await reviewAtRest(page);
  const box = (await handle.boundingBox())!;
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const y = await handle.evaluate(async (el, p) => {
    const row = el.closest<HTMLElement>('[data-testid="review-row"]')!;
    const list = row.parentElement!;
    if (!el.contains(document.elementFromPoint(p.x, p.y))) throw new Error('the drag handle is covered');
    const send = (type: string, y: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 38, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: y, buttons: 1, button: 0 }));
    const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const at = () => [...list.children].indexOf(row);
    const target = at() - p.places;
    // Before the press, so it comes before Motion's own listeners.
    const onlyFinger = (e: PointerEvent) => { if (e.pointerId !== 38) e.stopImmediatePropagation(); };
    window.addEventListener('pointermove', onlyFinger, true);
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', onlyFinger, true), { once: true });
    if (target < 0) throw new Error(`the row has fewer than ${p.places} rows above it`);
    send('pointerdown', p.y);
    let y = p.y - 8;
    send('pointermove', y);
    // Motion takes the row up on a later frame: the rest of the stroke waits for it.
    let lifted = false;
    for (let i = 0; i < 60 && !lifted; i++) {
      await frame();
      lifted = !!row.style.transform && row.style.transform !== 'none';
    }
    if (!lifted) throw new Error('the row never followed the finger');
    for (let i = 0; i < 200 && at() > target; i++) {
      y -= 3;
      send('pointermove', y);
      await frame();
    }
    if (at() !== target) throw new Error(`the row is at ${at()}, not ${target}`);
    return y;
  }, { ...from, places });
  await reviewAtRest(page);
  await whileHeld?.();
  await handle.evaluate((el, p) => void el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 38, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y, buttons: 0, button: 0 })), { x: from.x, y });
  await reviewAtRest(page);
}
