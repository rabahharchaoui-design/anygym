// PLAN FS1: the facts Quick's empty state words rely on (src/screens/quick/QuickScreen.tsx, quick-empty):
// "We only build with moves we can show you, and too few of them suit this gym and what you've told us."
// If one of these changes (a new approved demo, a new card rule), check that sentence again.
import { describe, expect, it } from 'vitest';
import { QUICK_DEPS } from '../../data/quick';
import { demoFor } from '../../data/exerciseInfo';
import type { GymKit } from '../picker';
import type { GeneratorInput } from '../generator';
import { canBuild } from '../quick';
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
    expect(distinct).toEqual(['Bodyweight_Squat', 'Butt_Lift_Bridge', 'Crunches', 'Handstand_Push-Ups', 'Incline_Push-Up', 'Jackknife_Sit-Up', 'Pushups', 'Single_Leg_Glute_Bridge', 'Sit-Up']);
  });

  it('a gym with no equipment builds for a lifter past the first months, so the words never blame bodyweight demos', () => {
    for (const experience of ['months', '1_2y', '3y'] as const) expect(canBuild(base({ experience }), QUICK_DEPS), experience).toBe(true);
  });

  it('the empty state is still reached at a gym with no equipment by what the person told us: a new lifter, no answer, or a never list', () => {
    expect(canBuild(base({ experience: 'new' }), QUICK_DEPS)).toBe(false);
    expect(canBuild(base(), QUICK_DEPS)).toBe(false);
    const never = ['Bodyweight_Squat', 'Pushups', 'Incline_Push-Up', 'Handstand_Push-Ups', 'Single_Leg_Glute_Bridge', 'Butt_Lift_Bridge', 'crunch', 'Sit-Up'];
    expect(canBuild(base({ experience: '1_2y', never }), QUICK_DEPS)).toBe(false);
  });
});
