// PLAN POL1 (the owner's request of Dec 18): where each screen was scrolled, kept by route, so coming
// back to a screen (Back from a pushed screen, a tab tapped again) shows it where it was.
//
// The rule: Back (a pop, or any move to a shallower screen) and a tab switch come back to the kept
// place; a push, a fresh open and the same tab tapped again start at the top. Each place is kept with
// the row that was at the top of the screen (its key and how far it sat under the top), so a write
// that changed the list above it (a workout deleted, a gym added) still shows that same row in the
// same spot; when that row is gone, the plain scroll offset is used, clamped to the page. Keys are
// whole routes (`/history/abc` is never `/history/def`), so a place is never restored into another
// screen. Only in memory: a reload starts at the top, and a restore or an import forgets everything.
// Pure: no screen, no database (ui/ScrollSpot.tsx reads and writes the page).

export type Anchor = { key: string; offset: number };
export type Spot = { top: number; anchor: Anchor | null };

/** Routes kept at most; the least recently left goes first. */
const MAX_KEPT = 60;
const spots = new Map<string, Spot>();

export function rememberSpot(key: string, spot: Spot): void {
  spots.delete(key);
  spots.set(key, spot);
  if (spots.size > MAX_KEPT) spots.delete(spots.keys().next().value as string);
}

export function recallSpot(key: string): Spot | null {
  return spots.get(key) ?? null;
}

export function forgetSpot(key: string): void {
  spots.delete(key);
}

/** A restore or an import replaced the data: no place from before is used again. */
export function clearSpots(): void {
  spots.clear();
}

/** How the app moved to a screen (ui/nav.ts NavKind, kept as a string here). */
export type ArrivalKind = string;

/**
 * True when arriving at a screen should show it where it was left. `fromDepth` is null on the app's
 * first screen. Back and a tab switch restore; a push, an expand or a fade (a new screen) do not; a
 * move that did not say how (an edge swipe back, a redirect) restores only when it went shallower.
 */
export function arrivalRestores(kind: ArrivalKind, fromDepth: number | null, toDepth: number): boolean {
  if (fromDepth === null) return false;
  if (kind === 'tab' || kind === 'pop') return true;
  if (kind === 'push' || kind === 'expand' || kind === 'fade') return false;
  return toDepth < fromDepth;
}

/**
 * Where to scroll to: the kept row's place now (`anchorTop`, its top in the page's scroll space, or
 * null when it is gone) less its old offset, else the kept offset; never past the page's end.
 * `reached` is false while the page is still too short for it (rows not drawn yet).
 */
export function resolveTop(spot: Spot, anchorTop: number | null, maxTop: number): { top: number; reached: boolean } {
  const want = Math.max(0, anchorTop !== null && spot.anchor ? anchorTop - spot.anchor.offset : spot.top);
  const max = Math.max(0, maxTop);
  return { top: Math.min(want, max), reached: want <= max + 1 };
}

/**
 * The first row whose bottom is below the page's top, by binary search over rows in page order
 * (`bottoms[i]` is row i's bottom, in screen pixels; `top` the page's top edge). -1 when none is.
 */
export function firstVisible(bottoms: (i: number) => number, count: number, top: number): number {
  let lo = 0;
  let hi = count - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (bottoms(mid) > top + 1) {
      found = mid;
      hi = mid - 1;
    } else lo = mid + 1;
  }
  return found;
}
