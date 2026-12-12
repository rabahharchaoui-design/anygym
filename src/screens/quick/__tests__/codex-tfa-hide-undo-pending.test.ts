import { expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  slots: [] as unknown[], cursor: 0,
  recordNever: vi.fn(), undoNever: vi.fn(),
}));
vi.mock('react', () => ({
  useState(initial: unknown) {
    const i = h.cursor++;
    if (!(i in h.slots)) h.slots[i] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
    return [h.slots[i], (value: unknown) => { h.slots[i] = typeof value === 'function' ? (value as (v: unknown) => unknown)(h.slots[i]) : value; }];
  },
  useRef(initial: unknown) {
    const i = h.cursor++;
    if (!(i in h.slots)) h.slots[i] = { current: initial };
    return h.slots[i];
  },
  useMemo: (fn: () => unknown) => fn(),
  useEffect: () => {},
}));
vi.mock('../../../db/quick', () => ({ recordNever: h.recordNever, undoNever: h.undoNever, recordLeft: vi.fn() }));
vi.mock('../../../lib/hints', () => ({ hints: { seen: () => true, dismiss: vi.fn() } }));
vi.mock('../../../lib/quick', () => ({
  END_LINE: '', SHOW_SIX_AFTER: 3, dropItem: (items: unknown[], at: number) => items.filter((_, i) => i !== at),
  dropSlot: vi.fn(), quickAvoids: () => false, safePairs: (items: unknown[]) => items,
  sixOf: () => [], swapItem: vi.fn(), swapPool: () => [],
}));
vi.mock('../../../lib/quickNotes', () => ({ withNotes: (items: unknown[]) => items }));

import { useDeck, type Curating } from '../useDeck';

// audit-audit-commits-20261211-6.md finding 2; SPEC 13 and 20.3:
// Undo restores the exercise and must not let a failed hide retry ban it again.
it.fails('keeps an undone exercise available when the pending hide fails and its notice is retried', async () => {
  h.slots = [];
  h.recordNever.mockReset();
  h.undoNever.mockReset();
  let rejectHide!: (error: Error) => void;
  let hidden = false;
  h.recordNever.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectHide = reject; }));
  h.recordNever.mockImplementation(async () => { hidden = true; });
  h.undoNever.mockImplementation(async () => { hidden = false; });
  let neverNow: string[] = [];
  const setNeverNow = (update: string[] | ((previous: string[]) => string[])) => {
    neverNow = typeof update === 'function' ? update(neverNow) : update;
  };
  const render = () => { h.cursor = 0; return useDeck(null, null, neverNow, setNeverNow, vi.fn()); };
  let deck = render();
  deck.setStage({ items: [
    { id: 'exercise-a', origin: 'exercise-a', name: 'A', slot: 'a' },
    { id: 'exercise-b', origin: 'exercise-b', name: 'B', slot: 'b' },
  ], index: 0, tried: {}, lefts: {}, changed: false, removed: [], workout: 'w' } as unknown as Curating);
  deck = render();
  deck.never();
  deck = render();
  expect(deck.notice?.undo).toBeTypeOf('function');
  deck.notice!.undo!();
  deck = render();
  expect(deck.stage?.items[0]?.id).toBe('exercise-a');
  expect(neverNow).not.toContain('exercise-a');
  rejectHide(new Error('hide write failed'));
  await Promise.resolve();
  deck = render();
  // A retry, if offered, must preserve the latest decision to restore the exercise.
  deck.notice?.retry?.();
  await Promise.resolve();
  expect(hidden).toBe(false);
});
