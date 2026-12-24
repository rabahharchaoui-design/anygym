// PLAN FS1: the facts Quick's empty state words rely on (src/screens/quick/QuickScreen.tsx, quick-empty):
// "We only build with moves we can show you, and too few of them suit this gym and what you've told us."
// If one of these changes (a new approved demo, a new card rule), check that sentence again.
// PLAN Q3c: the empty state is gated on the eight target rows (canBuild asks them).
import { describe, expect, it } from 'vitest';
import { QUICK_DEPS } from '../../data/quick';
import { demoFor } from '../../data/exerciseInfo';
import type { GymKit } from '../picker';
import type { GeneratorInput } from '../generator';
import { canBuild } from '../quick';
import { buildTarget } from '../quickTargets';
import { sureGear } from '../quickDeck';
import { requiresOf } from '../swap';

const NOTHING: GymKit = { equipment: [], dumbbellRange: null };
const data = QUICK_DEPS.data;
const base = (extra: Partial<GeneratorInput> = {}): GeneratorInput => ({ goals: ['muscle'], gym: NOTHING, ...extra });

/** Every exercise id Quick can offer: the plan exercises and every pattern ladder's candidates. */
const allIds = (): string[] => [...new Set([...Object.keys(data.planExercises), ...Object.values(data.patterns).flatMap((l) => l.candidates.map((c) => c.id))])];

describe('Quick empty state facts (FS1)', () => {
  it('bodyweight moves have sure demos since D0: exactly these, by movement', () => {
    const sure = allIds().filter((id) => requiresOf(data, id) !== null && sureGear(data, id, NOTHING) && demoFor(id) !== null);
    // One exercise each (crunch and Crunches are the same move).
    const distinct = [...new Set(sure.map((id) => data.sameAs(id)))].sort();
    // PLAN D1 batch 4: Dead Bug's replacement pictures are shown.
    expect(distinct).toEqual(['Bodyweight_Squat', 'Butt_Lift_Bridge', 'Crunches', 'Dead_Bug', 'Handstand_Push-Ups', 'Incline_Push-Up', 'Jackknife_Sit-Up', 'Pushups', 'Single_Leg_Glute_Bridge', 'Sit-Up']);
  });

  it('a gym with no equipment builds for a lifter past the first months, so the words never blame bodyweight demos', () => {
    for (const experience of ['months', '1_2y', '3y'] as const) expect(canBuild(base({ experience }), QUICK_DEPS), experience).toBe(true);
  });

  // PLAN Q3c (a deliberate change): the gate asks the eight target rows now, not the older style cards.
  // Until Q3c a new lifter (or no experience answer) at a gym with no equipment was "Not enough here"
  // although the Push and Legs rows each build a bodyweight workout; now Quick opens on those rows.
  // PLAN D1 batch 4: Dead Bug's demo gives Abs its third sure core move, so Abs builds here too.
  it('a new lifter or no experience answer at a gym with no equipment can build: Push, Legs and Abs, bodyweight', () => {
    for (const b of [base({ experience: 'new' }), base()]) {
      expect(canBuild(b, QUICK_DEPS)).toBe(true);
      const input = { base: b, minutes: 30 as const, recent: [] };
      const rows = Object.fromEntries((['push', 'pull', 'legs', 'chest', 'back', 'full', 'abs'] as const).map((t) => [t, buildTarget({ id: t, builds: t }, input, QUICK_DEPS)]));
      expect(Object.entries(rows).filter(([, r]) => r.ok).map(([t]) => t)).toEqual(['push', 'legs', 'abs']);
      for (const t of ['push', 'legs', 'abs'] as const) {
        const r = rows[t]!;
        if (!r.ok) throw new Error(t);
        // Every move is one we can show and needs no gear at all.
        for (const it of r.concept.items) {
          expect(demoFor(it.id), it.id).not.toBeNull();
          expect(requiresOf(data, it.id), it.id).toEqual([]);
        }
      }
    }
  });

  it('the empty state is still reached at a gym with no equipment by a never list over every bodyweight move', () => {
    const never = ['Bodyweight_Squat', 'Pushups', 'Incline_Push-Up', 'Handstand_Push-Ups', 'Single_Leg_Glute_Bridge', 'Butt_Lift_Bridge', 'crunch', 'Sit-Up'];
    expect(canBuild(base({ experience: '1_2y', never }), QUICK_DEPS)).toBe(false);
  });
});
