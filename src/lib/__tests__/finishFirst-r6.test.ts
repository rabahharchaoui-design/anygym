// PLAN R6 (4): what waits for what, said once for Settings' restore and Today's "Update ready".
import { describe, expect, it } from 'vitest';
import { finishFirst } from '../finishFirst';

describe('finishFirst (PLAN R6 4)', () => {
  it('names the workout or the run that is in the way', () => {
    expect(finishFirst({ workout: true, run: false }, 'update')).toBe('Finish your workout first, then update.');
    expect(finishFirst({ workout: false, run: true }, 'update')).toBe('Finish your run first, then update.');
    expect(finishFirst({ workout: false, run: true }, 'restore')).toBe('Finish your run first, then restore.');
    expect(finishFirst({ workout: true, run: true }, 'restore')).toBe('Finish your workout first, then restore.');
  });
  it('nothing in the way: no words', () => {
    expect(finishFirst({ workout: false, run: false }, 'update')).toBeNull();
  });
});
