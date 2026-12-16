// The finish celebration's timeline (PLAN M18b, docs/finish-celebration.md Sequence): every piece
// marked data-seq inside the screen is given its WAAPI animation at its time from motion.ts FINISH.
// Transforms and opacity only, so it runs on the compositor; fill 'backwards' keeps a piece in its
// first frame until its turn and leaves nothing behind once done (its CSS is the end state). A
// badge waits for its picture to decode (or FINISH.artWaitMs, then its name in type shows). Returns
// skip (every animation jumps to its end) and cancel (leave mid sequence: nothing left running).
import { EASE_CSS, FINISH } from '../../../ui/motion';
import { tick } from '../../../ui/haptics';
import { sweepFrames } from '../../../ui/ringSweep';

type Frames = Keyframe[];

/** PLAN 5.2: when the XP gain lands, with the week ring's words once the ring has filled. */
export const XP_AT = FINISH.ringAt + FINISH.ringMs - 240;
const UP = (px: number): Frames => [
  { opacity: 0, transform: `translate3d(0, ${px}px, 0)` },
  { opacity: 1, transform: 'translate3d(0, 0, 0)' },
];
const SPRING_OUT = EASE_CSS.spring;

/** Each piece: its frames, start and length (i: its place among the same kind). */
function plan(kind: string, i: number, el: HTMLElement): { frames: Frames; at: number; ms: number; easing?: string } | null {
  switch (kind) {
    case 'kicker':
      return { frames: UP(8), at: FINISH.kickerAt, ms: 240 };
    case 'hero':
      return { frames: [{ opacity: 0, transform: 'translate3d(0, 14px, 0) scale(0.92)' }, { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }], at: FINISH.heroAt, ms: FINISH.heroMs, easing: SPRING_OUT };
    case 'saved':
      return { frames: UP(6), at: FINISH.heroAt + 140, ms: 240 };
    case 'stat':
      return { frames: UP(16), at: FINISH.statsAt + i * FINISH.statStagger, ms: FINISH.statMs };
    case 'vslast':
      return { frames: UP(6), at: FINISH.vsLastAt, ms: 240 };
    case 'ring':
      return { frames: [{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'scale(1)' }], at: FINISH.ringAt - 220, ms: 280 };
    case 'ring-right':
    case 'ring-left': {
      const side = kind === 'ring-right' ? 'right' : 'left';
      const frames = sweepFrames(Number(el.dataset.fraction ?? 0)).map((f) => ({ offset: f.offset, transform: `rotate(${f[side]}deg)` }));
      return { frames, at: FINISH.ringAt, ms: FINISH.ringMs, easing: 'linear' };
    }
    case 'ring-words':
      return { frames: UP(6), at: FINISH.ringAt + FINISH.ringMs - 240, ms: 240 };
    // PLAN 5.2: the XP gain, level and lines arrive with the ring's words; the bar fills with the ring.
    case 'xp':
      return { frames: UP(6), at: XP_AT, ms: 240 };
    case 'xp-bar': {
      const scale = (v: string | undefined) => `scaleX(${Number(v ?? 0)})`;
      return { frames: [{ transform: scale(el.dataset.from) }, { transform: scale(el.dataset.to) }], at: FINISH.ringAt, ms: FINISH.ringMs };
    }
    case 'pr':
      return { frames: [{ opacity: 0, transform: 'translate3d(-14px, 0, 0)' }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }], at: FINISH.prsAt + i * FINISH.prStagger, ms: 300 };
    case 'streak':
      return { frames: UP(10), at: FINISH.streakAt, ms: 280 };
    case 'badge':
      return {
        frames: [
          { opacity: 0, transform: 'scale(0.6)', offset: 0 },
          { opacity: 1, transform: 'scale(1.08)', offset: 0.6 },
          { opacity: 1, transform: 'scale(1)', offset: 1 },
        ],
        at: FINISH.badgesAt + i * FINISH.badgeStagger,
        ms: FINISH.badgeMs,
      };
    case 'pulse':
      return { frames: [{ opacity: 0.7, transform: 'scale(0.8)' }, { opacity: 0, transform: 'scale(1.45)' }], at: FINISH.badgesAt + i * FINISH.badgeStagger + 120, ms: FINISH.pulseMs };
    case 'badge-words':
      return { frames: UP(6), at: FINISH.badgesAt + i * FINISH.badgeStagger + 200, ms: 240 };
    case 'more':
      return { frames: UP(6), at: FINISH.badgesAt + FINISH.badgeStagger * 3, ms: 240 };
    case 'stamp':
      return {
        frames: [
          { opacity: 0, transform: `rotate(${FINISH.stampTurn - 10}deg) scale(1.2)` },
          { opacity: 1, transform: `rotate(${FINISH.stampTurn}deg) scale(1)` },
        ],
        at: FINISH.stampAt,
        ms: FINISH.stampMs,
        easing: EASE_CSS.drop,
      };
    case 'rest':
      return { frames: UP(10), at: FINISH.restAt, ms: 280 };
    default:
      return null;
  }
}

/** Resolves when the picture inside `el` has decoded, failed, or waited too long (its name shows then). */
function artReady(el: HTMLElement): Promise<void> {
  const img = el.querySelector('img');
  if (!img) return Promise.resolve();
  const decoded = img.decode ? img.decode().catch(() => undefined) : Promise.resolve();
  return Promise.race([decoded, new Promise<void>((r) => setTimeout(r, FINISH.artWaitMs))]);
}

export type Sequence = { skip: () => void; cancel: () => void; done: Promise<void> };

/**
 * `from` (PLAN 5.3): the moment of the timeline the root starts at, so a screen showing only some of
 * the pieces (the run summary's badges) plays them at once with the same springs, never a second copy.
 */
export function playSequence(root: HTMLElement, onEnd: () => void, from = 0): Sequence {
  const timers: number[] = [];
  let live = true;
  const t0 = performance.now();
  const counts = new Map<string, number>();
  const start = (el: HTMLElement) => {
    const kind = el.dataset.seq!;
    const i = counts.get(kind) ?? 0;
    counts.set(kind, i + 1);
    const planned = plan(kind, i, el);
    if (!planned) return;
    const p = { ...planned, at: planned.at - from };
    const run = (delay: number) => {
      if (!live) return;
      delete el.dataset.wait;
      el.animate(p.frames, { duration: p.ms, delay: Math.max(0, delay), easing: p.easing ?? EASE_CSS.out, fill: 'backwards' });
    };
    if (kind === 'badge') {
      // The spring waits for the picture, never for longer than artWaitMs; one light haptic as it lands.
      void artReady(el).then(() => {
        if (!live) return;
        const delay = p.at - (performance.now() - t0);
        run(delay);
        timers.push(window.setTimeout(() => live && tick(), Math.max(0, delay) + p.ms * 0.6));
      });
      return;
    }
    run(p.at);
  };
  root.querySelectorAll<HTMLElement>('[data-seq]').forEach(start);
  let resolveDone!: () => void;
  const done = new Promise<void>((r) => (resolveDone = r));
  const end = () => {
    if (!live) return;
    live = false;
    timers.forEach(clearTimeout);
    resolveDone();
    onEnd();
  };
  timers.push(window.setTimeout(end, Math.max(0, FINISH.totalMs - from) + (root.querySelector('[data-seq="badge"]') ? FINISH.artWaitMs : 0)));
  const all = () => root.getAnimations({ subtree: true });
  return {
    skip: () => {
      root.querySelectorAll<HTMLElement>('[data-wait]').forEach((el) => delete el.dataset.wait);
      for (const a of all()) a.finish();
      end();
    },
    cancel: () => {
      live = false;
      timers.forEach(clearTimeout);
      for (const a of all()) a.cancel();
      resolveDone();
    },
    done,
  };
}
