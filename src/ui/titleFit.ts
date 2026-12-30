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

/** Up to this many characters a title is sized by its longest word alone; a longer one is measured to take two lines. */
const SHORT_TITLE = 28;
export const isLongTitle = (title: string): boolean => title.length > SHORT_TITLE;

/** The CSS variable a giant title takes (TopBar.module.css, IntakeReveal.module.css); a long one starts from it (useTitleFit.ts). */
export const titleVars = (title: string): Record<string, string> => ({ '--title-em': titleEm(title).toFixed(3) });

/** The biggest size from `biggest` down to `floor`, in half pixels, that `fits`; null when not even the floor does. */
export function biggestFit(biggest: number, floor: number, fits: (size: number) => boolean): number | null {
  if (!fits(floor)) return null;
  let low = Math.round(floor * 2);
  let high = Math.max(low, Math.floor(biggest * 2));
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (fits(mid / 2)) low = mid;
    else high = mid - 1;
  }
  return low / 2;
}
