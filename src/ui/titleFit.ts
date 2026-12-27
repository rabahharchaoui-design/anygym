// PLAN R7 (5): how wide the longest word of a giant title is, in em of Inter 900 at the giant
// tracking (-0.045 em), so the title can take the biggest size at which every word fits its line:
// it shrinks, it never breaks a word. Pure layout geometry, like dataFieldFit.ts for numbers.

/** Letter spacing of the giant title (TopBar.module.css .large[data-giant]). */
const TRACKING = -0.045;
// Advance widths of Inter 900, rounded up: the wide letters, the narrow ones, everything else.
const WIDE = 0.98;
const NARROW = 0.42;
const OTHER = 0.72;
/** A character of a wide script, plus room (it carries no tracking of its own). */
const WIDE_SCRIPT = 1.06;
/** A little room so a rounding pixel never pushes a word onto two lines. */
const SAFETY = 1.04;

function advance(ch: string): number {
  // PLAN YOU1: a name in a wide script (Chinese, Japanese, Korean) takes a full em per character.
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(ch)) return WIDE_SCRIPT;
  if (/[mwMW@]/.test(ch)) return WIDE;
  if (/[iljtfrI1.,:;'’!|-]/.test(ch)) return NARROW;
  return OTHER;
}

const widthOf = (text: string): number => [...text].reduce((sum, ch) => sum + advance(ch) + TRACKING, 0);

/** The printed width in em of the longest word of `title`. Never less than one letter. */
export function titleEm(title: string): number {
  const words = title.split(/\s+/).filter(Boolean);
  return Math.max(OTHER, ...words.map(widthOf)) * SAFETY;
}

/**
 * Up to this many characters a title is sized by its longest word alone. A longer one (a plan made around their
 * joints says so in its name, 32 characters or more) is sized to take two lines, never four or five; the few
 * lengths between step down to that, so one letter more is never half the size.
 */
const SHORT_TITLE = 28;
const TWO_LINES_FROM = 32;
/** The biggest a giant title gets (--text-mono-title) as a line of this many em: where the steps start from. */
const BIGGEST_EM = 4;

const wordsOf = (title: string): string[] => title.split(/\s+/).filter(Boolean);
export const isLongTitle = (title: string): boolean => title.length > SHORT_TITLE && wordsOf(title).length > 1;

/** The line width in em a title is sized to: its longest word, or for a long title the line at which it takes two. */
export function titleLineEm(title: string): number {
  const word = titleEm(title);
  if (!isLongTitle(title)) return word;
  const words = wordsOf(title);
  const two = Math.min(...words.slice(1).map((_, i) => Math.max(widthOf(words.slice(0, i + 1).join(' ')), widthOf(words.slice(i + 1).join(' '))))) * SAFETY;
  const step = Math.min(1, (title.length - SHORT_TITLE) / (TWO_LINES_FROM - SHORT_TITLE));
  // Even steps in size, so in 1 / em.
  return Math.max(word, 1 / ((1 - step) / Math.max(word, BIGGEST_EM) + step / two));
}

/** The CSS variables a fitted title takes (TopBar.module.css, IntakeReveal.module.css): a long one never goes under body text. */
export const titleVars = (title: string): Record<string, string> => ({ '--title-em': titleLineEm(title).toFixed(3), ...(isLongTitle(title) ? { '--title-min': 'var(--text-mono-body)' } : {}) });
