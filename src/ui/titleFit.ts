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

/** The printed width in em of the longest word of `title`. Never less than one letter. */
export function titleEm(title: string): number {
  const words = title.split(/\s+/).filter(Boolean);
  const widest = Math.max(OTHER, ...words.map((w) => [...w].reduce((sum, ch) => sum + advance(ch) + TRACKING, 0)));
  return widest * SAFETY;
}
