// The Point & Lift confidence rule, in one place (docs/point-and-lift.md and Pluto's README section 3).
// Three pips and one word, never a percentage: a classifier score is not a calibrated probability.
// The thresholds are placeholders until the model is measured on real photos, then set from that.
import type { Guess } from './types';

export const THRESHOLDS = {
  /** Sure: the top guess at least this... */
  sure: 0.85,
  /** ...and at least this far ahead of the next. */
  sureLead: 0.25,
  /** Likely: the top guess at least this. Below it: Maybe. */
  likely: 0.6,
  /** Maybe whenever the top two are closer than this. */
  closeCall: 0.15,
  /** A guess under this is no guess: "Not sure what this is". */
  floor: 0.15,
} as const;

export type ConfidenceLevel = 'sure' | 'likely' | 'maybe' | 'none';

export type Confidence = {
  level: ConfidenceLevel;
  /** Filled pips, 0 to 3. */
  pips: 0 | 1 | 2 | 3;
  /** The one word shown, null when there is no guess. */
  word: 'Sure' | 'Likely' | 'Maybe' | null;
  /** The accessibility label ("Match: Sure"), null when there is no guess. */
  label: string | null;
  /** The guesses worth showing, best first: at most 3, none under the floor. */
  shown: Guess[];
};

// Scores arrive as decimals; compare at a fixed precision so 0.85 - 0.60 counts as 0.25 ahead.
const atLeast = (a: number, b: number) => Math.round(a * 1e6) >= Math.round(b * 1e6);

const LEVELS = {
  sure: { pips: 3, word: 'Sure' },
  likely: { pips: 2, word: 'Likely' },
  maybe: { pips: 1, word: 'Maybe' },
} as const;

/** The level for a set of guesses (any order). */
export function confidenceOf(guesses: readonly Guess[]): Confidence {
  const shown = [...guesses]
    .filter((g) => Number.isFinite(g.confidence) && atLeast(g.confidence, THRESHOLDS.floor))
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);
  const top = shown[0];
  if (!top) return { level: 'none', pips: 0, word: null, label: null, shown: [] };
  const lead = top.confidence - (shown[1]?.confidence ?? 0);
  const level: Exclude<ConfidenceLevel, 'none'> =
    atLeast(top.confidence, THRESHOLDS.sure) && atLeast(lead, THRESHOLDS.sureLead)
      ? 'sure'
      : atLeast(top.confidence, THRESHOLDS.likely) && atLeast(lead, THRESHOLDS.closeCall)
        ? 'likely'
        : 'maybe';
  const { pips, word } = LEVELS[level];
  return { level, pips, word, label: `Match: ${word}`, shown };
}
