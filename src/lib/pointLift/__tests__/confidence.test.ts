// PL-a: the confidence rule on each side of every threshold (docs/point-and-lift.md, Pluto README 3).
import { describe, expect, it } from 'vitest';
import { confidenceOf, THRESHOLDS } from '../confidence';

const g = (...cs: number[]) => cs.map((confidence, i) => ({ id: `m${i}`, confidence }));
const level = (...cs: number[]) => confidenceOf(g(...cs)).level;

describe('confidenceOf', () => {
  it('uses the documented thresholds', () => {
    expect(THRESHOLDS).toEqual({ sure: 0.85, sureLead: 0.25, likely: 0.6, closeCall: 0.15, floor: 0.15 });
  });

  it('Sure: top 0.85 or more and 0.25 or more ahead; three pips, the word is the label', () => {
    expect(confidenceOf(g(0.85, 0.6))).toMatchObject({ level: 'sure', pips: 3, word: 'Sure', label: 'Match: Sure' });
    expect(level(0.95)).toBe('sure');
    expect(level(0.849, 0.5)).toBe('likely');
  });

  it('Sure needs the 0.25 lead: just under it is Likely', () => {
    expect(level(0.9, 0.65)).toBe('sure');
    expect(level(0.9, 0.651)).toBe('likely');
  });

  it('Likely: 0.60 to 0.85; just under 0.60 is Maybe', () => {
    expect(confidenceOf(g(0.6))).toMatchObject({ level: 'likely', pips: 2, word: 'Likely', label: 'Match: Likely' });
    expect(level(0.76)).toBe('likely');
    expect(level(0.74)).toBe('likely');
    expect(level(0.599)).toBe('maybe');
  });

  it('Maybe whenever the top two are within 0.15, even when the top is high', () => {
    expect(level(0.75, 0.6)).toBe('likely');
    expect(level(0.75, 0.601)).toBe('maybe');
    expect(level(0.97, 0.9)).toBe('maybe');
    expect(confidenceOf(g(0.5, 0.2))).toMatchObject({ level: 'maybe', pips: 1, word: 'Maybe', label: 'Match: Maybe' });
  });

  it('no guess at 0.15 or more: none, no word, nothing shown', () => {
    expect(confidenceOf(g(0.149, 0.1))).toEqual({ level: 'none', pips: 0, word: null, label: null, shown: [] });
    expect(confidenceOf([])).toMatchObject({ level: 'none', shown: [] });
    expect(level(0.15)).toBe('maybe');
  });

  it('a guess under the floor neither shows nor narrows the lead', () => {
    const c = confidenceOf(g(0.9, 0.1));
    expect(c.level).toBe('sure');
    expect(c.shown.map((s) => s.id)).toEqual(['m0']);
  });

  it('shows at most 3, best first, whatever order they arrive in; ignores non numbers', () => {
    const c = confidenceOf([
      { id: 'a', confidence: 0.2 },
      { id: 'b', confidence: 0.5 },
      { id: 'c', confidence: Number.NaN },
      { id: 'd', confidence: 0.4 },
      { id: 'e', confidence: 0.3 },
    ]);
    expect(c.shown.map((s) => s.id)).toEqual(['b', 'd', 'e']);
    expect(c.level).toBe('maybe');
  });
});
