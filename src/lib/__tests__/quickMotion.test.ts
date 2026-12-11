// PLAN Q6: the grow's target math, the stamp decision and the Quick spring sampler.
import { describe, expect, it } from 'vitest';
import { growTransform, stampFor } from '../quickMotion';
import { EASE_LINEAR, QUICK, QUICK_SPRING, springLinear } from '../../ui/motion';

describe('growTransform (the target type growing into the deck title)', () => {
  it('scales by the font ratio and lands the glyph tops on the title', () => {
    const from = { left: 20, top: 300, font: 44, line: 44 };
    const to = { left: 60, top: 50, font: 19, line: 22.8 };
    const t = growTransform(from, to);
    expect(t.scale).toBeCloseTo(19 / 44, 6);
    expect(t.x).toBe(40);
    // The copy's glyph top after the transform is the title's glyph top.
    const glyphTop = from.top + t.y + t.scale * ((from.line - from.font) / 2);
    expect(glyphTop).toBeCloseTo(to.top + (to.line - to.font) / 2, 6);
  });
  it('the same box is no movement', () => {
    const b = { left: 10, top: 10, font: 20, line: 24 };
    expect(growTransform(b, b)).toEqual({ x: 0, y: 0, scale: 1 });
  });
  it('a box with no font size (not laid out) is no movement, never NaN', () => {
    expect(growTransform({ left: 0, top: 0, font: 0, line: 0 }, { left: 5, top: 5, font: 19, line: 23 })).toEqual({ x: 0, y: 0, scale: 1 });
  });
});

describe('stampFor (stamps say exactly what happened)', () => {
  it('Keep is Keep', () => expect(stampFor('keep', false)).toBe('Keep'));
  it('Swap only when something is put in', () => {
    expect(stampFor('swap', true)).toBe('Swap');
    expect(stampFor('swap', false)).toBeNull();
  });
  it('Remove has no stamp (its Undo line says it)', () => expect(stampFor('remove', true)).toBeNull());
});

describe('the Quick spring (motion.ts)', () => {
  const stops = (s: string) => s.slice('linear('.length, -1).split(', ').map((p) => Number(p.split(' ')[0]));
  it('starts at 0, ends at 1, overshoots a little and settles', () => {
    const v = stops(springLinear(QUICK_SPRING.stiffness, QUICK_SPRING.damping));
    expect(v[0]).toBe(0);
    expect(v[v.length - 1]).toBe(1);
    const peak = Math.max(...v);
    expect(peak).toBeGreaterThan(1.02);
    expect(peak).toBeLessThan(1.1);
    expect(Math.abs(v[v.length - 2]! - 1)).toBeLessThan(0.02);
  });
  it('a critically damped spring never overshoots', () => {
    expect(Math.max(...stops(springLinear(400, 40)))).toBeLessThanOrEqual(1);
  });
  it('is the sampled QUICK_SPRING, and every moment stays inside 280 ms; Reduce Motion is one 150 ms fade', () => {
    expect(EASE_LINEAR.quickSpring).toBe(springLinear(QUICK_SPRING.stiffness, QUICK_SPRING.damping));
    for (const ms of [QUICK.growMs, QUICK.fillMs, QUICK.stampMs, QUICK.flipMs, QUICK.collapseMs]) expect(ms).toBeLessThanOrEqual(280);
    expect(QUICK.reducedMs).toBe(150);
  });
});
