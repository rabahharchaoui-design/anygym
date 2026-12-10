import { expect, it } from 'vitest';
import { legacyDeckKey } from '../deckMemory';

// TF1-quicksettings (audit-commits-20261203-1 finding 1): a deck kept under a focus idea's key from
// before the target rows (Q3a1) opens as the target row of the same name; other old ideas have no row.
it('maps a focus idea key to its target row and nothing else', () => {
  expect(legacyDeckKey('focus:chest')).toBe('target:chest');
  expect(legacyDeckKey('focus:legs')).toBe('target:legs');
  expect(legacyDeckKey('focus:best')).toBeNull();
  expect(legacyDeckKey('focus:glutes')).toBeNull();
  expect(legacyDeckKey('strength')).toBeNull();
  expect(legacyDeckKey('target:chest')).toBeNull();
});
