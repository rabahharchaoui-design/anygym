// PLAN Q3a0: each of Quick's eight targets as a workout from the existing pieces, or an explicit
// "not available" with its reason (never a padded workout, never a nearer day under the target's name).
import { describe, expect, it } from 'vitest';
import { QUICK_DEPS } from '../../data/quick';
import { equipmentPreset } from '../../db/gyms';
import { GYM_TYPE_OF, presetEquipment } from '../intake/funnel';
import type { GymKit } from '../picker';
import { QUICK_TARGETS, targetMenu, type TrainTargetId } from '../quickCards';
import { fits } from '../quickShow';
import type { QuickDeps, QuickInput } from '../quick';
import { buildTarget, missingWords } from '../quickTargets';

const kitOf = (place: 'full' | 'hotel' | 'home'): GymKit => ({ equipment: presetEquipment(place), dumbbellRange: equipmentPreset(GYM_TYPE_OF[place], 'lb').dumbbellRange });
const input = (gym: GymKit, minutes: number): QuickInput => ({ base: { goals: ['muscle'], gym, experience: '1_2y' }, minutes, recent: [] });
const build = (t: TrainTargetId, gym: GymKit, minutes: number, deps: QuickDeps = QUICK_DEPS) => buildTarget({ id: t, builds: t }, input(gym, minutes), deps);
const TITLE: Record<Exclude<TrainTargetId, 'abs'>, string> = { push: 'Push day', pull: 'Pull day', legs: 'Leg day', chest: 'Chest day', back: 'Back day', full: 'Full body circuit' };

describe('Q3a0: targets that build at a full gym', () => {
  for (const minutes of [30, 45, 60])
    it(`${minutes} min: push, pull, legs, chest, back and full body each build their own day, inside the minutes`, () => {
      for (const t of Object.keys(TITLE) as (keyof typeof TITLE)[]) {
        const r = build(t, kitOf('full'), minutes);
        expect(r.ok, `${t} ${minutes}`).toBe(true);
        if (!r.ok) continue;
        expect(r.concept.title).toBe(TITLE[t]);
        expect(fits(r.concept.minutes, minutes)).toBe(true);
        expect(r.concept.items.length).toBeGreaterThan(0);
        // Only moves with a sure demo (the Quick pool's gate).
        for (const it of r.concept.items) expect(QUICK_DEPS.usable(it.id), it.id).toBe(true);
      }
    });
});

describe('Q3a0: not available, with the reason', () => {
  it('Abs: not available while fewer than 3 core moves have a sure demo (never padded with other moves)', () => {
    const fewer: QuickDeps = { ...QUICK_DEPS, usable: (id) => QUICK_DEPS.usable(id) && id !== 'dead-bug' && id !== 'Dead_Bug' };
    for (const minutes of [15, 30, 45, 60]) {
      const r = build('abs', kitOf('full'), minutes, fewer);
      expect(r).toMatchObject({ ok: false, target: 'abs', reason: 'few-moves' });
      if (!r.ok) expect(r.words).toBe(missingWords('abs', 'few-moves', minutes));
    }
  });
  it('Abs builds since D1 batch 4 gave Dead Bug its demo: crunch, sit-up and dead bug, core moves only, at any gym', () => {
    for (const place of ['full', 'hotel', 'home'] as const)
      for (const minutes of [15, 30, 45, 60]) {
        const r = build('abs', kitOf(place), minutes);
        expect(r.ok, `${place} ${minutes}`).toBe(true);
        if (r.ok) {
          expect(r.concept.items.map((i) => i.id)).toContain('dead-bug');
          for (const it of r.concept.items) expect(QUICK_DEPS.profile(it.id).pattern, it.id).toBe('core');
        }
      }
  });
  it('Abs builds core moves only once more core demos are approved (a fake approved set)', () => {
    const more = new Set(['Hanging_Leg_Raise', 'Cable_Crunch', 'Reverse_Crunch', 'dead-bug']);
    const approved: QuickDeps = { ...QUICK_DEPS, usable: (id) => QUICK_DEPS.usable(id) || more.has(id) };
    const r = build('abs', kitOf('full'), 15, approved);
    expect(r.ok).toBe(true);
    if (r.ok) for (const it of r.concept.items) expect(approved.profile(it.id).pattern).toBe('core');
  });
  it('a hotel: Chest and Back are not available (never a Push or Pull day under their names); Push and Pull build', () => {
    for (const t of ['chest', 'back'] as const) expect(build(t, kitOf('hotel'), 45)).toMatchObject({ ok: false, reason: 'few-moves' });
    expect(build('push', kitOf('hotel'), 45)).toMatchObject({ ok: true, concept: { title: 'Push day' } });
    expect(build('pull', kitOf('hotel'), 45)).toMatchObject({ ok: true, concept: { title: 'Pull day' } });
  });
  // PLAN D1 batch 4: Butterfly's demo (the plan's machine chest fly) now shows, so Chest fits 15 min
  // (bench press and the machine fly); Back is the full gym target that still does not.
  it('a full gym at 15 min: the barbell row does not fit, so a lighter row leads the Back day (one more sure demo never takes a day away)', () => {
    const r = build('back', kitOf('full'), 15);
    expect(r).toMatchObject({ ok: true, concept: { title: 'Back day' } });
    if (r.ok) {
      expect(r.concept.items[0]!.id).not.toBe('barbell-bent-over-row');
      expect(fits(r.concept.minutes, 15)).toBe(true);
    }
    expect(build('chest', kitOf('full'), 15)).toMatchObject({ ok: true, concept: { title: 'Chest day' } });
  });
  it('a target that does not fit the time says to try another time', () => {
    const one: QuickDeps = { ...QUICK_DEPS, usable: (id) => QUICK_DEPS.usable(id) && (QUICK_DEPS.profile(id).pattern !== 'horizontal pull' || id === 'barbell-bent-over-row') };
    const r = build('back', kitOf('full'), 15, one);
    expect(r).toMatchObject({ ok: false, reason: 'no-fit', words: 'Back does not fit 15 min here. Try another time.' });
  });
  it('a home gym: no pull moves we can show, so Pull is not available', () => {
    expect(build('pull', kitOf('home'), 45)).toMatchObject({ ok: false, reason: 'few-moves', words: 'Not enough moves we can show you here for a pull workout.' });
  });
});

describe('Q3a0: the menu entries', () => {
  it('every menu entry gets a result in menu order; Best for today builds what it points at', () => {
    const menu = targetMenu([], Date.now()).targets;
    const out = menu.map((e) => buildTarget(e, input(kitOf('full'), 45), QUICK_DEPS));
    expect(out.map((r) => r.target)).toEqual([...QUICK_TARGETS]);
    // No history: Best for today is Full body.
    expect(out[0]).toMatchObject({ ok: true, target: 'best', builds: 'full', concept: { title: 'Full body circuit' } });
  });
});

describe('Q3a1: every target keeps the Quick rules for the person', () => {
  it('a brand new lifter never gets a heavy barbell only lift in any target (Full body circuit included)', () => {
    const heavyBarbell = ['barbell-back-squat', 'Barbell_Bench_Press_-_Medium_Grip', 'barbell-bent-over-row', 'barbell-straight-leg-romanian-deadlift', 'barbell-incline-bench-press', 'overhead-press'];
    for (const minutes of [15, 30, 45, 60])
      for (const t of ['push', 'pull', 'legs', 'chest', 'back', 'full'] as const) {
        const r = buildTarget({ id: t, builds: t }, { base: { goals: ['muscle'], gym: kitOf('full'), experience: 'new' }, minutes, recent: [] }, QUICK_DEPS);
        if (r.ok) for (const it of r.concept.items) expect(heavyBarbell, `${t} ${minutes} ${it.id}`).not.toContain(it.id);
      }
  });
});
