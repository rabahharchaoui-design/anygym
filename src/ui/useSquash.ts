// PLAN POL2: the one toggle squash, shared by the sliding toggle's line (SlidingToggle, Segmented) and
// the switch's knob (Switch). The CSS puts the knob where the value says, at once; this plays the slide
// there as a WAAPI transform (compositor only), stretched on its way. It never delays the value, and
// with Reduce Motion it plays nothing (the knob is simply there).
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { EASE_CSS, SQUASH } from './motion';
import { squashFrames, translateXOf } from './squash';
import { useReducedMotionLive } from './useReducedMotionLive';

const xOf = (el: HTMLElement) => translateXOf(getComputedStyle(el).transform);

/** Plays the squash slide on `ref` each time `at` changes (the picked index, on or off). */
export function useSquash(ref: RefObject<HTMLElement | null>, at: unknown): void {
  const reduce = useReducedMotionLive();
  const last = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      last.current = null;
      return;
    }
    const running = typeof el.getAnimations === 'function' ? el.getAnimations() : [];
    // Mid slide (a quick second tap): it carries on from where it is on screen now.
    const from = running.length ? xOf(el) : last.current;
    running.forEach((a) => a.cancel());
    const to = xOf(el);
    last.current = to;
    if (from === null || reduce || Math.abs(to - from) < 1 || typeof el.animate !== 'function') return;
    el.style.willChange = 'transform';
    const anim = el.animate(squashFrames(from, to), { duration: SQUASH.ms, easing: EASE_CSS.out });
    const done = () => {
      if (el.getAnimations().length === 0) el.style.willChange = '';
    };
    anim.onfinish = done;
    anim.oncancel = done;
  }, [ref, at, reduce]);
}
