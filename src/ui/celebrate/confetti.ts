// The finish screen's flat confetti (PLAN M18b, docs/finish-celebration.md Sequence 1): about 40
// rectangles and squares, never circles; 60% white, 25% titanium, 15% ice blue; one burst from the
// headline with a slight tumble and gravity, settled off screen. Pure and seeded, so every burst and
// recording is the same. Each piece is a list of transform and opacity keyframes for WAAPI (the
// compositor runs them; nothing here touches layout).
import { seeded } from './seeded';

export type ConfettiColor = 'white' | 'titanium' | 'ice';
export type ConfettiFrame = { offset: number; transform: string; opacity: number };
export type ConfettiPiece = { color: ConfettiColor; w: number; h: number; frames: ConfettiFrame[] };

/** The colour split of `count` pieces: 60 / 25 / 15, rounded so they add up. */
export function confettiColors(count: number): ConfettiColor[] {
  const ice = Math.round(count * 0.15);
  const titanium = Math.round(count * 0.25);
  const white = Math.max(0, count - ice - titanium);
  return [...Array<ConfettiColor>(white).fill('white'), ...Array<ConfettiColor>(titanium).fill('titanium'), ...Array<ConfettiColor>(ice).fill('ice')];
}

const SAMPLES = 9;

/**
 * The pieces of one burst for a screen `width` by `height` (px), from the origin they are placed at.
 * They rise, spread, fall past the bottom of the screen and fade out in the last part.
 */
export function confettiPieces(count: number, width: number, height: number, seed = 18): ConfettiPiece[] {
  const rand = seeded(seed);
  const between = (a: number, b: number) => a + (b - a) * rand();
  const g = 2.2 * height;
  return confettiColors(count).map((color, i) => {
    const square = i % 3 === 0;
    const w = Math.round(between(6, 10));
    const h = square ? w : Math.round(between(10, 16));
    const vx = between(-0.6, 0.6) * width;
    const vy = between(-0.9, -0.55) * height;
    const r0 = between(0, 360);
    const spin = between(180, 540) * (rand() < 0.5 ? -1 : 1);
    const phase = between(0, Math.PI * 2);
    const flips = between(1, 2.5);
    const frames: ConfettiFrame[] = [];
    for (let k = 0; k < SAMPLES; k++) {
      const t = k / (SAMPLES - 1);
      // Air drag slows the spread a little; gravity pulls it down past the screen's foot.
      const x = vx * (t - 0.35 * t * t);
      const y = vy * t + g * t * t;
      const tumble = Math.cos(phase + t * flips * Math.PI * 2);
      const scaleY = Math.abs(tumble) < 0.15 ? Math.sign(tumble || 1) * 0.15 : tumble;
      frames.push({
        offset: t,
        transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(r0 + spin * t).toFixed(1)}deg) scaleY(${scaleY.toFixed(3)})`,
        opacity: t < 0.75 ? 1 : Number((1 - (t - 0.75) / 0.25).toFixed(3)),
      });
    }
    return { color, w, h, frames };
  });
}
