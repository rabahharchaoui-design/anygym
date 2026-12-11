// PLAN SV5 (B): the rest timer and the chip belong to the newest tapped set that landed; a set
// tapped earlier whose write lands later changes neither. Display only: nothing here saves.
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

function screen(sessionId: string) {
  const entries = [
    quickEntry('a', 'Squat', 'barbell', 0, 120, { sets: 1, restSec: 120 }),
    quickEntry('b', 'Bench', 'barbell', 1, 60, { sets: 3, restSec: 60 }),
    quickEntry('c', 'Row', 'barbell', 2, 45, { sets: 3, restSec: 45 }),
  ];
  const w = { entries, done: {}, restOf: () => 90, userRestOf: () => undefined, nameOf: (id: string) => id } as unknown as Workout;
  const setRest = vi.fn();
  const showChip = vi.fn();
  const setJustDone = vi.fn();
  const deps = { w, sessionId, order: ['a', 'b', 'c'], setRest, setJustDone, showChip, chipTimer: { current: undefined }, setChip: vi.fn(), goList: vi.fn(), switchExercise: vi.fn() };
  const on = (id: string) => useAfterSet({ ...deps, exerciseId: id }).onLogged;
  return { on, setRest, showChip, setJustDone };
}

it('three sets landing out of order: only the newest tap starts the rest; older landings change nothing', () => {
  const { on, setRest, showChip, setJustDone } = screen('s3');
  on('c')('c', 'work', 30); // tapped third, landed first
  expect(setRest).toHaveBeenCalledTimes(1);
  expect(setRest).toHaveBeenLastCalledWith(expect.objectContaining({ totalSec: 45 }));
  on('a')('a', 'work', 10); // tapped first (completes Squat), landed second
  on('b')('b', 'work', 20); // tapped second, landed last
  expect(setRest).toHaveBeenCalledTimes(1);
  expect(showChip).not.toHaveBeenCalled();
  expect(setJustDone).not.toHaveBeenCalled();
});

it('landings in tap order each act, as before', () => {
  const { on, setRest } = screen('s-in-order');
  on('b')('b', 'work', 1);
  on('c')('c', 'work', 2);
  expect(setRest).toHaveBeenCalledTimes(2);
  expect(setRest).toHaveBeenLastCalledWith(expect.objectContaining({ totalSec: 45 }));
});

it('a landing with no tap time (a mark from before SV1) acts as it always did', () => {
  const { on, setRest } = screen('s-legacy');
  on('c')('c', 'work', 5);
  on('b')('b', 'work');
  expect(setRest).toHaveBeenCalledTimes(2);
  expect(setRest).toHaveBeenLastCalledWith(expect.objectContaining({ totalSec: 60 }));
});

it('each workout keeps its own order', () => {
  const one = screen('s-one');
  const two = screen('s-two');
  one.on('b')('b', 'work', 100);
  two.on('b')('b', 'work', 50);
  expect(two.setRest).toHaveBeenCalledTimes(1);
});
