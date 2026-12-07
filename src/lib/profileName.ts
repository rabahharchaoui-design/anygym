// PLAN YOU1: the name on the You tab. Pure: what the giant title says, the limit, and the one
// letter of the photo circle when there is no photo. The name never leaves the phone.

/** The most a name can be, in characters as the person sees them (the Name row and the intake). */
export const NAME_MAX = 24;

/** What the You tab says when there is no name. */
export const NO_NAME = 'You';

const graphemes = (s: string): string[] => {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s), (x) => x.segment);
  return Array.from(s);
};

/** The name as saved: spaces trimmed and collapsed, at most NAME_MAX characters. Empty: no name. */
export function cleanName(raw: string | undefined | null): string {
  const one = (raw ?? '').replace(/\s+/g, ' ').trim();
  return graphemes(one).slice(0, NAME_MAX).join('').trim();
}

/** The giant title: the first word of the name, or "You" when there is none. */
export function displayName(name: string | undefined | null): string {
  return cleanName(name).split(' ')[0] || NO_NAME;
}

/**
 * The circle's letter: the first letter of the first word, upper case (any script: "é" gives "É",
 * "张" stays "张"). A name with no letter in its first word (digits, emoji only) has no monogram.
 */
export function monogram(name: string | undefined | null): string | null {
  const word = cleanName(name).split(' ')[0] ?? '';
  const letter = graphemes(word).find((g) => /^\p{L}/u.test(g));
  if (!letter) return null;
  const upper = letter.toUpperCase();
  // A letter whose capital is two letters (ß → SS) stays as written: the circle holds one.
  return graphemes(upper).length === 1 ? upper : letter;
}
