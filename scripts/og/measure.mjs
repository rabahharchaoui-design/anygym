// PLAN OG2: measures a rendered link preview card from its pixels (raw RGB or RGBA rows), so
// render.mjs can fail a card that is off centre or has dead space. Pure: buffer in, numbers out.
//
// A pixel is "content" when it differs from the card's graphite by more than TOLERANCE in some channel.
// The dark graphite steps (#16181b, #1f2125) fall inside it on purpose: on a dark chat they read as
// empty (the owner's note on card C, Dec 19), so they never count as filling space.
// The bottom bands span the whole width, so they are left out (from bandTop down): with them in,
// every column would hold something and the dead space check could never fail.

export const TOLERANCE = 24;
export const LIMITS = { offset: 4, marginDiff: 8, emptyFraction: 0.15 };

/** One flag per column: does the area from row 0 to bandTop hold any content pixel? */
export function contentColumns(raw, { width, channels, bandTop, bg = [0x11, 0x12, 0x14], tolerance = TOLERANCE }) {
  const cols = new Uint8Array(width);
  for (let y = 0; y < bandTop; y++) {
    const row = y * width * channels;
    for (let x = 0; x < width; x++) {
      if (cols[x]) continue;
      const i = row + x * channels;
      if (Math.abs(raw[i] - bg[0]) > tolerance || Math.abs(raw[i + 1] - bg[1]) > tolerance || Math.abs(raw[i + 2] - bg[2]) > tolerance) cols[x] = 1;
    }
  }
  return cols;
}

/** First and last row (above bandTop) that hold content. */
function contentRows(raw, { width, channels, bandTop, bg = [0x11, 0x12, 0x14], tolerance = TOLERANCE }) {
  let top = -1;
  let bottom = -1;
  for (let y = 0; y < bandTop; y++) {
    const row = y * width * channels;
    for (let x = 0; x < width; x++) {
      const i = row + x * channels;
      if (Math.abs(raw[i] - bg[0]) > tolerance || Math.abs(raw[i + 1] - bg[1]) > tolerance || Math.abs(raw[i + 2] - bg[2]) > tolerance) {
        if (top < 0) top = y;
        bottom = y;
        break;
      }
    }
  }
  return { top, bottom };
}

/** The longest run of columns with no content, in pixels. */
export function longestEmptyRun(cols) {
  let best = 0;
  let run = 0;
  for (const c of cols) {
    run = c ? 0 : run + 1;
    if (run > best) best = run;
  }
  return best;
}

/**
 * The lockup's margins and centring (from its own leftmost and rightmost content pixel), the longest
 * empty band, and where the group sits vertically above the bands.
 */
export function measureCard(raw, opts) {
  const { width, bandTop } = opts;
  const cols = contentColumns(raw, opts);
  const first = cols.indexOf(1);
  const last = cols.lastIndexOf(1);
  if (first < 0) return { empty: true, longestEmpty: width, emptyFraction: 1 };
  const marginLeft = first;
  const marginRight = width - 1 - last;
  const longestEmpty = longestEmptyRun(cols);
  const { top, bottom } = contentRows(raw, opts);
  return {
    marginLeft,
    marginRight,
    marginDiff: Math.abs(marginLeft - marginRight),
    offset: (first + last) / 2 - (width - 1) / 2,
    longestEmpty,
    emptyFraction: longestEmpty / width,
    marginTop: top,
    marginBottom: bandTop - 1 - bottom,
    verticalOffset: (top + bottom) / 2 - (bandTop - 1) / 2,
  };
}

/** What is wrong with a measured card, in words; empty when it passes. */
export function problems(m, limits = LIMITS) {
  if (m.empty) return ['the card has no content'];
  const out = [];
  if (Math.abs(m.offset) > limits.offset) out.push(`the lockup is ${m.offset.toFixed(1)} px off centre (limit ${limits.offset})`);
  if (m.marginDiff > limits.marginDiff) out.push(`left and right margins differ by ${m.marginDiff} px (limit ${limits.marginDiff})`);
  if (m.emptyFraction > limits.emptyFraction) out.push(`a ${m.longestEmpty} px band holds only background (${(m.emptyFraction * 100).toFixed(1)}% of the width, limit ${limits.emptyFraction * 100}%)`);
  return out;
}
