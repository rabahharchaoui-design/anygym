import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { quickEntry } from '../../../lib/planWorkout';
import type { Workout } from '../useWorkout';
import { useAfterSet } from '../useAfterSet';

vi.mock('../../../ui/afterPaint', () => ({ afterPaint: (fn: () => void) => fn() }));
vi.mock('../../../lib/rest', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../../lib/rest')>(),
  saveRest: vi.fn(),
}));

beforeEach(() => vi.stubGlobal('window', { clearTimeout }));
afterEach(() => vi.unstubAllGlobals());

// SPEC 5.1 and 20.2: the latest checked set starts its rest, and a completion
// message belongs to its exercise. Audit audit-audit-screen-workout-20261129, MAJOR #1.
function delayedCallbacks() {
  const entries = [
    quickEntry('a', 'Squat', 'barbell', 0, 120, { sets: 1, restSec: 120 }),
    quickEntry('b', 'Bench', 'barbell', 1, 60, { sets: 2, restSec: 60 }),
  ];
  const w = { entries, done: {}, restOf: () => 90, userRestOf: () => undefined,
    nameOf: (id: string) => entries.find((entry) => entry.exerciseId === id)?.name ?? id } as unknown as Workout;
  const setRest = vi.fn();
  const showChip = vi.fn();
  const deps = { w, sessionId: 'session', order: ['a', 'b'], setRest,
    setJustDone: vi.fn(), showChip, chipTimer: { current: undefined },
    setChip: vi.fn(), goList: vi.fn(), switchExercise: vi.fn() };
  // These are the closures held by the two submissions, as in useLogRow's onLanded.
  const onA = useAfterSet({ ...deps, exerciseId: 'a' }).onLogged;
  const onB = useAfterSet({ ...deps, exerciseId: 'b' }).onLogged;
  return { onA, onB, setRest, showChip };
}

// Audit audit-audit-screen-workout-20261129, MAJOR #1: A's late save must not replace B's timer.
// PLAN SV5 (B): useLogRow passes each landing its ✓'s tap time (A tapped at 1, B at 2).
it('keeps the later checked exercise rest when an earlier save completes last', () => {
  const { onA, onB, setRest } = delayedCallbacks();
  onB('b', 'work', 2);
  expect(setRest).toHaveBeenLastCalledWith(expect.objectContaining({ totalSec: 60 }));
  onA('a', 'work', 1);
  expect(setRest).toHaveBeenLastCalledWith(expect.objectContaining({ totalSec: 60 }));
});

// Audit audit-audit-screen-workout-20261129, MAJOR #1: A's completion must not appear over B.
it('does not show an earlier exercise completion over the current exercise', () => {
  const { onA, onB, showChip } = delayedCallbacks();
  onB('b', 'work', 2);
  expect(showChip).not.toHaveBeenCalled();
  onA('a', 'work', 1);
  expect(showChip).not.toHaveBeenCalled();
});
