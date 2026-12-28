import type { Locator, Page } from '../fixtures';

// Dragging a row of a reorder list (Quick's review, the intake's priorities) the way a person does
// (PLAN Q5): hold a row's handle, wait until the row follows the finger, move at a steady pace until it
// has passed `places` neighbours, let the list come to rest, then let go. A row is always named by what
// it holds (an exercise id, a label): "the last row" is another row once a drag has moved it.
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
export const reviewAtRest = (page: Page) => listAtRest(rows(page).first());

/** The same for any list: `inside` is a row of it, or anything in a row. */
async function listAtRest(inside: Locator) {
  await inside.evaluate(async (el) => {
    const list = el.closest('li')!.parentElement!;
    let previous = '';
    let still = 0;
    for (let frame = 0; frame < 180 && still < 3; frame++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const positions = [...list.children].map((el) => { const r = el.getBoundingClientRect(); return `${r.x},${r.y},${r.width},${r.height}`; }).join(';');
      const animating = list.getAnimations({ subtree: true }).some((a) => a.playState === 'running');
      still = positions === previous && !animating ? still + 1 : 0;
      previous = positions;
    }
    if (still < 3) throw new Error('the rows did not come to rest');
  });
}

/**
 * Drags the row of exercise `id` up past `places` neighbours and lets go once the list is at rest.
 * `whileHeld` runs with the finger still down (a screenshot of the lifted row).
 */
export const dragRowUp = (page: Page, id: string, places = 1, whileHeld?: () => Promise<void>) => dragHandleUp(rowOf(page, id).getByTestId('review-handle'), places, whileHeld);

/** dragRowUp for a row of any reorder list (list items), by its drag handle. */
export async function dragHandleUp(handle: Locator, places = 1, whileHeld?: () => Promise<void>) {
  await handle.scrollIntoViewIfNeeded();
  await listAtRest(handle);
  const box = (await handle.boundingBox())!;
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const y = await handle.evaluate(async (el, p) => {
    const row = el.closest('li')!;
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
  await listAtRest(handle);
  await whileHeld?.();
  await handle.evaluate((el, p) => void el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 38, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y, buttons: 0, button: 0 })), { x: from.x, y });
  await listAtRest(handle);
}

/** What a drag did: the order (rows by test id) with the finger at each `y` px from where it pressed, and where the rows were drawn. */
export type DragLog = {
  steps: Array<{ y: number; order: string[] }>;
  end: string[];
  /** The furthest any other row was ever drawn from a resting place of the list, in px, every frame until the list rests. */
  between: number;
  /** The places the dragged row was drawn at after the finger let go. */
  dropTops: number[];
};

/**
 * Moves the finger along a fixed path from a row's handle, whatever the list does, then lets go. `path` is turning
 * points in row heights from the press (-1 is one row up), walked 3 px at a time. The first row's height is the unit.
 */
export async function dragHandleAlong(handle: Locator, path: number[]): Promise<DragLog> {
  await handle.scrollIntoViewIfNeeded();
  await listAtRest(handle);
  return handle.evaluate(async (el, turns) => {
    const row = el.closest('li')!;
    const list = row.parentElement!;
    const b = el.getBoundingClientRect();
    const from = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    const send = (type: string, y: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 38, pointerType: 'touch', isPrimary: true, clientX: from.x, clientY: from.y + y, buttons: type === 'pointerup' ? 0 : 1, button: 0 }));
    const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const order = () => [...list.children].map((li) => li.getAttribute('data-testid')!);
    const tops = () => [...list.children].map((li) => li.getBoundingClientRect().top);
    const slots = tops();
    const height = slots[1]! - slots[0]!;
    let between = 0;
    let watching = true;
    const dropTops: number[] = [];
    let dropped = false;
    const look = () => {
      for (const li of list.children) {
        const top = li.getBoundingClientRect().top;
        if (li !== row) between = Math.max(between, Math.min(...slots.map((s) => Math.abs(s - top))));
        else if (dropped && !dropTops.includes(Math.round(top))) dropTops.push(Math.round(top));
      }
      if (watching) requestAnimationFrame(look);
    };
    // As above: only this finger moves while it is down.
    const onlyFinger = (e: PointerEvent) => { if (e.pointerId !== 38) e.stopImmediatePropagation(); };
    window.addEventListener('pointermove', onlyFinger, true);
    send('pointerdown', 0);
    look();
    const steps: DragLogStep[] = [];
    type DragLogStep = { y: number; order: string[] };
    let y = 0;
    for (const turn of turns) {
      const to = Math.round(turn * height);
      while (y !== to) {
        y += Math.sign(to - y) * Math.min(3, Math.abs(to - y));
        send('pointermove', y);
        // The move is drawn on one frame and a swap it causes on the next.
        await frame();
        await frame();
        steps.push({ y, order: order() });
      }
    }
    dropped = true;
    send('pointerup', y);
    window.removeEventListener('pointermove', onlyFinger, true);
    for (let still = 0, last = '', i = 0; still < 5 && i < 180; i++) {
      await frame();
      const now = tops().join();
      still = now === last ? still + 1 : 0;
      last = now;
    }
    watching = false;
    return { steps, end: order(), between, dropTops };
  }, path);
}
