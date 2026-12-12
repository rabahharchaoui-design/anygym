import { expect, it, vi } from 'vitest';

// A small hook harness lets each render observe state changes before the next action.
const h = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0, recordNever: vi.fn() }));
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
vi.mock('../../../db/quick', () => ({ recordNever: h.recordNever, recordLeft: vi.fn(), undoNever: vi.fn() }));
vi.mock('../../../lib/hints', () => ({ hints: { seen: () => true, dismiss: vi.fn() } }));
vi.mock('../../../lib/quick', () => ({
  END_LINE: '', SHOW_SIX_AFTER: 3, dropItem: (items: unknown[], at: number) => items.filter((_, i) => i !== at),
  dropSlot: vi.fn(), quickAvoids: () => false, safePairs: (items: unknown[]) => items,
  sixOf: () => [], swapItem: vi.fn(), swapPool: () => [],
}));
vi.mock('../../../lib/quickNotes', () => ({ withNotes: (items: unknown[]) => items }));

import { useDeck, type Curating } from '../useDeck';

// audit-audit-commits-20261211-2.md finding 2; SPEC 20.3: Never show must
// save the chosen exercise while preserving subsequent deck decisions.
it.fails('retries the original hide after the user keeps it and moves to the next card', async () => {
  h.slots = [];
  h.recordNever.mockReset();
  h.recordNever.mockRejectedValueOnce(new Error('save failed')).mockResolvedValue(undefined);
  const render = () => { h.cursor = 0; return useDeck(null, null, [], vi.fn(), vi.fn()); };
  let deck = render();
  deck.setStage({ items: [
    { id: 'exercise-a', origin: 'exercise-a', name: 'A', slot: 'a' },
    { id: 'exercise-b', origin: 'exercise-b', name: 'B', slot: 'b' },
    { id: 'exercise-c', origin: 'exercise-c', name: 'C', slot: 'c' },
  ], index: 0, tried: {}, lefts: {}, changed: false, removed: [], workout: 'w' } as unknown as Curating);
  deck = render();
  deck.never();
  render(); // The optimistic hide has rendered before the save fails.
  await Promise.resolve();
  deck = render();
  expect(deck.stage?.items[deck.stage.index]?.id).toBe('exercise-a');
  expect(deck.notice?.retry).toBeTypeOf('function');
  deck.decide('keep');
  deck = render();
  expect(deck.stage?.items[deck.stage.index]?.id).toBe('exercise-b');
  deck.notice!.retry!();
  deck = render();
  expect(deck.stage?.items[deck.stage.index]?.id).toBe('exercise-b');
  expect(h.recordNever.mock.calls.map(([id]) => id)).toEqual(['exercise-a', 'exercise-a']);
});
