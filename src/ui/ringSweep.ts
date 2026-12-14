// The weekly ring's fill as two rotating halves (PLAN M18b): the arc is revealed by turning two
// clipped half rings, so the 600 ms ease out runs on transforms only (no stroke-dashoffset, no
// layout). Pure: the angle of each half at each sampled moment of the ease out.

export type SweepFrame = { offset: number; right: number; left: number };

/** The strong ease out of the app (motion.ts EASE.out is a bezier; a cubic out is close enough for sampling). */
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** The two halves' angles (degrees) for a ring `fraction` full: the right half first, up to 180, then the left. */
export function ringHalves(fraction: number): { right: number; left: number } {
  const deg = Math.max(0, Math.min(1, Number.isFinite(fraction) ? fraction : 0)) * 360;
  return { right: Math.min(180, deg), left: Math.max(0, deg - 180) };
}

/**
 * Keyframes of the fill from `from` (empty by default) to `fraction`, sampled along the ease out
 * (linear between samples). PLAN 5.1: Today's ring fills on from the value it last showed.
 */
export function sweepFrames(fraction: number, samples = 13, from = 0): SweepFrame[] {
  const end = ringHalves(fraction);
  const start = ringHalves(from);
  const a = start.right + start.left;
  const total = end.right + end.left;
  const out: SweepFrame[] = [];
  for (let k = 0; k < samples; k++) {
    const t = k / (samples - 1);
    const h = ringHalves((a + easeOut(t) * (total - a)) / 360);
    out.push({ offset: t, right: Number(h.right.toFixed(2)), left: Number(h.left.toFixed(2)) });
  }
  return out;
}
