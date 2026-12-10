// PLAN M19e: one motion system. Fails on a hard-coded duration or curve outside src/ui/motion.ts and
// src/styles/tokens.css (with a short allow list, each entry with its reason).
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script, no types
import { ALLOW, HOMES, checkCss, checkTs, scan } from '../motion-guard.mjs';

type Hits = Array<[number, string]>;
const css = (s: string) => (checkCss(s) as Hits).map(([l]) => l);
const ts = (s: string) => (checkTs(s) as Hits).map(([l]) => l);

describe('motion guard (PLAN M19e)', () => {
  it('the app has no hard-coded duration or curve outside motion.ts and tokens.css', () => {
    expect(scan(resolve(__dirname, '../..'))).toEqual([]);
  });

  it('CSS: catches durations, cubic-bezier and keyword curves in transitions and animations', () => {
    expect(css('.a {\n  transition: opacity 160ms var(--ease-out);\n}')).toEqual([2]);
    expect(css('.a {\n  animation: x 1.3s infinite;\n}')).toEqual([2]);
    expect(css('.a {\n  transition:\n    scale 200ms var(--ease-out),\n    opacity var(--dur-fast) ease-out;\n}')).toEqual([3, 4]);
    expect(css('.a { transition-timing-function: cubic-bezier(0.2, 0, 0, 1); }')).toEqual([1]);
    expect(css('.a { animation: x var(--dur-fast, 160ms) var(--ease-out); }')).toEqual([1]);
    expect(css('.a { --wait: 400ms; }')).toEqual([1]);
  });

  it('CSS: tokens, instant 0ms and linear pass; durations outside motion properties are not motion', () => {
    expect(css('.a {\n  transition: opacity var(--dur-fast) var(--ease-out);\n  transition-duration: 0ms;\n  animation: x var(--dur-follow) linear both;\n}')).toEqual([]);
    expect(css('.a { animation-delay: calc(var(--i) * var(--dur-stagger)); }')).toEqual([]);
    /* a comment with 160ms in it */
    expect(css('/* fades over 160ms */\n.a { opacity: 1; }')).toEqual([]);
  });

  it('TS: catches ms strings, beziers, literal durations, spring numbers, keyword easings and the mount-only hook', () => {
    expect(ts("el.style.transition = 'transform 160ms ease';")).toEqual([1]);
    expect(ts("const E = 'cubic-bezier(0.2, 0, 0, 1)';")).toEqual([1]);
    expect(ts('a.animate(f, { duration: 140 });')).toEqual([1]);
    expect(ts('a.animate(f, { duration: reduce ? 160 : D });')).toEqual([1]);
    expect(ts('exit={{ opacity: 0, transition: { duration: 0.16 } }}')).toEqual([1]);
    expect(ts("const S = { type: 'spring', visualDuration: 0.22, bounce: 0.2 };")).toEqual([1]);
    expect(ts("a.animate(f, { duration: D, easing: 'ease-out' });")).toEqual([1]);
    expect(ts("import { useReducedMotion } from 'motion/react';")).toEqual([1]);
  });

  it('TS: motion.ts values pass', () => {
    expect(ts('a.animate(f, { duration: DUR.fast, easing: EASE_CSS.out });')).toEqual([]);
    expect(ts("const t = { duration: DUR.nav / 1000, ease: [...EASE.push] };")).toEqual([]);
    expect(ts("exit={{ opacity: 0, transition: { duration: 0 } }}")).toEqual([]);
    expect(ts("el.style.transition = `transform ${DUR.fast}ms ${EASE_CSS.out}`;")).toEqual([]);
    expect(ts("'--delay': countUp ? `${d}ms` : '0ms',")).toEqual([]);
    expect(ts('const reduce = useReducedMotionLive();')).toEqual([]);
  });

  it('the homes are motion.ts and tokens.css; every allowed file says why', () => {
    expect(HOMES).toEqual(['src/ui/motion.ts', 'src/styles/tokens.css']);
    const allow = ALLOW as Record<string, string>;
    expect(Object.keys(allow).length).toBeLessThanOrEqual(6);
    for (const [file, reason] of Object.entries(allow)) {
      expect(file).toMatch(/^src\//);
      expect(reason.length, file).toBeGreaterThan(30);
    }
  });
});
