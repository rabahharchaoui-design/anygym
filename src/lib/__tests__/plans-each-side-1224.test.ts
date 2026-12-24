// Bug hunt Dec 24, item 4: a one sided plan item says "each side" in the plan viewer, as the workout does.
import { describe, expect, it } from 'vitest';
import { amountText, itemLine, setsText, type PlanBlock } from '../plans';

const row: PlanBlock = { kind: 'single', sets: 3, restSec: 60, items: [{ exerciseId: 'single-arm-dumbbell-row', name: 'Single Arm Dumbbell Row', reps: [8, 12], eachSide: true }] };
const plank: PlanBlock = { kind: 'single', sets: 3, items: [{ exerciseId: 'side-plank', name: 'Side Plank', seconds: 30, eachSide: true }] };
const lone: PlanBlock = { kind: 'single', sets: 1, items: [{ exerciseId: 'side-plank', name: 'Side Plank', seconds: 45, eachSide: true }] };

describe('each side in the plan viewer (bug hunt Dec 24, item 4)', () => {
  it('reps say each side, with the same words as the workout', () => {
    expect(itemLine(row, row.items[0]!)).toBe('3 sets × 8 to 12 reps each side · 60 s rest');
    expect(amountText({ reps: [8, 12] }, true)).toBe('8 to 12 reps each side');
  });
  it('holds say each side too', () => {
    expect(itemLine(plank, plank.items[0]!)).toBe('3 sets × 30 sec each side');
    expect(itemLine(lone, lone.items[0]!)).toBe('45 sec each side');
  });
  it('two sided items and the stretch block are unchanged', () => {
    expect(setsText({ sets: 4, reps: [8, 12] }, true)).toBe('4 sets × 8 to 12 reps');
    expect(setsText({ sets: 2, seconds: 80 }, false, true)).toBe('80 sec each side');
    expect(setsText({ sets: 2, seconds: 80 }, false, true, true)).toBe('80 sec each side');
  });
});
