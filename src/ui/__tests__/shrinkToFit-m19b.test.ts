import { describe, expect, it } from 'vitest';
import { fitSize } from '../useShrinkToFit';

// PLAN M19b: the You tab's Name value shrinks to fit its row, never cut, never grown.
describe('fitSize', () => {
  it('keeps the size when the words fit', () => {
    expect(fitSize(16, 200, 120, 11)).toBe(16);
    expect(fitSize(16, 200, 200.4, 11)).toBe(16);
  });
  it('shrinks in proportion, rounded down to half a pixel', () => {
    expect(fitSize(20.8, 210, 280, 11)).toBe(15.5);
    expect(fitSize(16, 120, 150, 11)).toBe(12.5);
  });
  it('never below the floor', () => {
    expect(fitSize(16, 50, 400, 11)).toBe(11);
  });
});
