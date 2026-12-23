// TF1 B (round 2): Looks right waits while the rack fields are unfinished; nothing else holds it.
import { describe, expect, it } from 'vitest';
import { rackHold } from '../gymCheck';

describe('rackHold (TF1 B)', () => {
  it('no dumbbells: nothing holds Looks right, whatever the fields showed', () => {
    expect(rackHold(false, false, true)).toBeNull();
    expect(rackHold(false, true, false)).toBeNull();
  });
  it('dumbbells with no saved rack: type it', () => {
    expect(rackHold(true, false, false)).toBe('Type the dumbbells it has');
    expect(rackHold(true, false, true)).toBe('Type the dumbbells it has');
  });
  it('a saved rack while the fields are half typed: finish it or turn them off (the saved rack is not the one shown)', () => {
    expect(rackHold(true, true, true)).toBe('Finish the dumbbells, or turn them off');
  });
  it('a saved rack the fields show: confirmable', () => {
    expect(rackHold(true, true, false)).toBeNull();
  });
});
