// PLAN M19e: one motion system. tokens.css mirrors motion.ts exactly; the doc's numbers are pinned.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DUR, EASE, MOTION_CSS, PAGE, PLATE, PUSH, TAB } from '../motion';

const css = readFileSync(resolve(__dirname, '../../styles/tokens.css'), 'utf8');
const declared = new Map([...css.matchAll(/^\s*(--(?:dur|ease)-[a-z-]+|--tab-rise|--plate-settle):\s*([^;]+);/gm)].map((m) => [m[1]!, m[2]!.trim()]));

describe('M19e motion tokens', () => {
  it('tokens.css declares every motion.ts value, with the same number', () => {
    for (const [name, value] of Object.entries(MOTION_CSS)) expect(declared.get(name), name).toBe(value);
  });
  it('tokens.css declares no motion property that motion.ts does not know', () => {
    for (const name of declared.keys()) expect(MOTION_CSS[name], name).toBeDefined();
  });
  it('the doc numbers: pushes 220 ms on cubic-bezier(0.2, 0, 0, 1), fades 160 ms, odometer 150 to 250 ms, check 180 ms', () => {
    expect(DUR.nav).toBe(220);
    expect(PAGE.durationMs).toBe(DUR.nav);
    expect(EASE.push).toEqual([0.2, 0, 0, 1]);
    expect(PUSH).toMatchObject({ type: 'tween', duration: 0.22, ease: [0.2, 0, 0, 1] });
    expect(DUR.fast).toBe(160);
    expect(DUR.roll).toBeGreaterThanOrEqual(150);
    expect(DUR.roll).toBeLessThanOrEqual(250);
    expect(DUR.check).toBe(180);
  });
  it('tabs crossfade with a 12 px rise, plates settle 2 px', () => {
    expect(TAB).toEqual({ durationMs: 160, risePx: 12 });
    expect(PLATE.settlePx).toBe(2);
  });
});
