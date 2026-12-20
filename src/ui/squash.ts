// PLAN POL2 (the owner's request of Dec 18, pass 2): toggle squash. A sliding knob or line stretches
// along its travel and settles round: pure keyframes from where it is to where it goes (px on x).
import { SQUASH } from './motion';

type Squash = { stretch: number; squeeze: number; peakAt: number };

/** Keyframes for one slide from x `from` to x `to` (px): transform only, ending at scale 1. */
export function squashFrames(from: number, to: number, s: Squash = SQUASH): Keyframe[] {
  const mid = from + (to - from) * s.peakAt;
  return [
    { transform: `translateX(${from}px) scale(1, 1)`, offset: 0 },
    { transform: `translateX(${mid}px) scale(${s.stretch}, ${s.squeeze})`, offset: s.peakAt },
    { transform: `translateX(${to}px) scale(1, 1)`, offset: 1 },
  ];
}

/** The x translation (px) of a computed transform ('none' or a matrix). */
export function translateXOf(transform: string): number {
  const m = /^matrix\(([^)]*)\)$/.exec(transform.trim());
  if (m) return Number(m[1]!.split(',')[4]) || 0;
  const m3 = /^matrix3d\(([^)]*)\)$/.exec(transform.trim());
  if (m3) return Number(m3[1]!.split(',')[12]) || 0;
  return 0;
}
