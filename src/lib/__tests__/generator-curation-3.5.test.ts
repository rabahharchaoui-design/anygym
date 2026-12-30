// PLAN 3.5: the plan generator (SPEC 14, 15): the curation from every intake answer.
import { describe, expect, it } from 'vitest';
import { generate } from '../../data/generator';
import { profileFor } from '../../data/order';
import { SWAP_DATA } from '../../data/patterns';
import { type GeneratorInput } from '../generator';
import { easyOnAvoids, heaviestOf, isCompound } from '../order';
import { patternOf } from '../swap';
import { DAYS } from '../intake/options';
import { FULL, HOTEL, ok, itemsOf } from './generatorKit';
import { vi as viTimeout } from 'vitest';
// PLAN 3.6u: a heavy test file (the GitHub runner is six to eight times slower than a laptop). An explicit limit
// sized for the runner, never a retry.
viTimeout.setConfig({ testTimeout: 30_000 });

describe('Main leads, Also adds (SPEC 14)', () => {
  it('Also fat loss on muscle: same reps, plus the finisher', () => {
    const r = generate({ goals: ['muscle', 'fat_loss'], experience: '1_2y', days: 3, minutes: 75, gym: FULL });
    expect(r.ok && r.applied.alsoUsed).toBe(true);
    expect(r.ok && r.plan.goal).toBe('muscle');
    expect(r.ok && r.plan.days.every((d) => d.finisher?.minutes === 10)).toBe(true);
  });
  it('Also strength: the first big lift of each day trains heavy', () => {
    const plan = ok({ goals: ['muscle', 'strength'], experience: '1_2y', days: 3, minutes: 75, gym: FULL });
    for (const d of plan.days) {
      const items = d.blocks.flatMap((b) => (b.type === 'single' ? [b] : b.items));
      const lead = heaviestOf(items.map((i) => profileFor(i.id)))!;
      expect(items.find((i) => i.id === lead.id)!.reps).toEqual([4, 6]);
      expect(items.filter((i) => i.id !== lead.id && isCompound(profileFor(i.id))).every((i) => i.reps![0] === 8)).toBe(true);
    }
  });
  it('an Also goal that changes nothing is said so', () => {
    const r = generate({ goals: ['muscle', 'tone'], days: 3, gym: FULL });
    expect(r.ok && r.applied.alsoUsed).toBe(false);
  });
});

describe('plan curation from the intake (SPEC 15)', () => {
  const base: GeneratorInput = { goals: ['muscle'], experience: '1_2y', days: 3, minutes: 75, gym: FULL };
  it('never wanted exercises never appear, even when loved too', () => {
    const plain = ok(base);
    const first = itemsOf(plain)[0]!.id;
    const without = ok({ ...base, never: [first], love: [first] });
    expect(itemsOf(without).map((i) => SWAP_DATA.sameAs(i.id))).not.toContain(SWAP_DATA.sameAs(first));
  });
  it('a loved exercise is included where it fits, and named', () => {
    const r = generate({ ...base, love: ['dumbbell-bench-press'] });
    expect(r.ok && itemsOf(r.plan).map((i) => i.id)).toContain('dumbbell-bench-press');
    expect(r.ok && r.applied.loved).toEqual(['dumbbell-bench-press']);
  });
  it('a loved exercise the gym cannot do is reported, never forced in', () => {
    const r = generate({ ...base, gym: HOTEL, love: ['barbell-back-squat'] });
    expect(r.ok && itemsOf(r.plan).map((i) => i.id)).not.toContain('barbell-back-squat');
    expect(r.ok && r.applied.lovedMissed).toEqual(['barbell-back-squat']);
  });
  it.each(['lower_back', 'knees', 'shoulders', 'wrists', 'hips', 'neck'])('go easy on %s: no lift that loads it', (joint) => {
    for (const days of DAYS) {
      const plan = ok({ ...base, days, easyOn: [joint] });
      for (const it of itemsOf(plan)) expect(easyOnAvoids([joint], profileFor(it.id)), it.id).toBe(false);
    }
  });
  it('knees: no lunges or loaded squats (leg press instead, SPEC 15); lower back: no barbell squats, deadlifts or bent over rows', () => {
    const knees = itemsOf(ok({ ...base, easyOn: ['knees'] }));
    expect(knees.some((i) => patternOf(SWAP_DATA, i.id) === 'lunge')).toBe(false);
    expect(knees.filter((i) => patternOf(SWAP_DATA, i.id) === 'squat').every((i) => /leg-press/.test(i.id))).toBe(true);
    expect(knees.map((i) => i.id)).toContain('leg-press');
    const back = itemsOf(ok({ ...base, easyOn: ['lower_back'] })).map((i) => i.id);
    for (const id of ['barbell-back-squat', 'deadlift', 'romanian-deadlift', 'barbell-bent-over-row']) expect(back).not.toContain(id);
  });
  it.each(['chest', 'back', 'shoulders', 'arms', 'core', 'glutes', 'legs'] as const)('focus %s retains its priority sets (2 to 4, more only toward 12 sets a week) through replacement or growth', (focus) => {
    const r = generate({ ...base, focus: [focus] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const f = r.applied.focus.find((x) => x.id === focus);
    expect(f, focus).toBeDefined();
    expect(f!.sets).toBeGreaterThanOrEqual(2);
    const report = r.applied.focusReport!;
    const p = report.priorities.find((p) => p.id === focus)!;
    // PLAN 3.6g: its share is 4; past that only toward 12 sets a week for a muscle of it still under (13 when the last step is a 2 set move), never more than 12 extra in all.
    const weakest = p.parts?.length ? Math.min(...p.parts.map((x) => x.sets)) : p.total;
    // PLAN 3.6g2: with 60 minutes or more (or no time limit) a single pick climbs on toward 16, at 75 toward 18 (one more when the last step is a 2 set move).
    expect(f!.sets <= 4 || weakest <= 19, `${focus}: +${f!.sets}, weakest ${weakest}`).toBe(true);
    expect(f!.sets).toBeLessThanOrEqual(12);
    expect(p.extra).toBe(f!.sets);
    expect(report.spent).toBeLessThanOrEqual(report.budget);
  });
  it('arms shares one bounded budget while retaining both biceps and triceps', () => {
    const r = generate({ ...base, focus: ['arms'] });
    expect(r.ok && r.applied.focus[0]?.sets).toBeGreaterThanOrEqual(2);
    // PLAN 3.6g: past +4 only toward 12 sets a week for the biceps and the triceps, inside the weekly budget of 12.
    expect(r.ok && r.applied.focus[0]?.sets).toBeLessThanOrEqual(12);
    if (r.ok) {
      const arms = r.applied.focusReport!.priorities[0]!;
      if (arms.extra > 4) expect(Math.min(...arms.parts!.map((x) => x.sets))).toBeLessThanOrEqual(13);
      const patterns = itemsOf(r.plan).map((p) => patternOf(SWAP_DATA, p.id));
      expect(patterns).toContain('biceps');
      expect(patterns).toContain('triceps');
    }
  });
  it('whole body balance adds nothing and claims nothing', () => {
    const r = generate({ ...base, focus: ['balance'] });
    expect(r.ok && r.applied.focus).toEqual([]);
    expect(r.ok && r.applied.focusMissed).toEqual([]);
  });
  it('style: machines first, free weights first, bodyweight first among what fits', () => {
    const first = (style: 'machines' | 'free' | 'bodyweight') => ok({ ...base, style }).days[0]!.blocks.map((b) => (b.type === 'single' ? b.id : b.items[0]!.id));
    expect(first('machines')).toContain('Smith_Machine_Squat');
    expect(first('free')).toContain('barbell-back-squat');
    expect(first('bodyweight')).toContain('Bodyweight_Squat');
  });
  it('focus muscles go earlier in the day, never before the big lifts (SPEC 22 rule 2)', () => {
    const plan = ok({ ...base, focus: ['arms'] });
    for (const d of plan.days) {
      const profiles = d.blocks.flatMap((b) => (b.type === 'single' ? [b] : b.items)).map((i) => profileFor(i.id));
      const firstArm = profiles.findIndex((p) => p.pattern === 'biceps' || p.pattern === 'triceps');
      if (firstArm === -1) continue;
      expect(profiles.slice(firstArm).some((p) => p.tier === 0 && p.role === 'lift')).toBe(false);
    }
  });
});
