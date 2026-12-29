// A full phone in the plan and the settings: the plan in use, its day and week, the schedule, the time
// budget, a built plan, the questions, the profile's name, rest and units, Undo of an import and what
// Quick learns all make their own room.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generate } from '../../data/generator';
import { profileFor } from '../../data/order';
import { planById } from '../../data/plans';
import { presetEquipment, type IntakeAnswers } from '../../lib/intake/funnel';
import { generatorInputOf } from '../../lib/intake/yourPlan';
import { trimDay } from '../../lib/timeBudget';
import { ensureFirstGym } from '../bootstrap';
import { undoImport, writeImport } from '../importHistory';
import { saveIntake, setProfileUnits } from '../intake';
import { NextDayRefusedError, choosePlan, choosePlanUndoable, rebuildWeek, setFinishNextDay, setNextDay, undoChoosePlan, undoRebuildWeek } from '../planState';
import { setProfileName } from '../profileName';
import { recordLeft, recordNever, recordQuickMinutes, recordShown } from '../quick';
import { commitRedo } from '../redoCommit';
import { setRestDefault } from '../restDefault';
import { saveGeneratedPlan } from '../savedPlans';
import { dismissWeeklySchedule, saveFixedWeekdays, saveWeeklySchedule } from '../schedule';
import { AnyGymDB } from '../schema';
import { rememberBudget, setWorkoutTrim, undoWorkoutTrim } from '../timeBudget';
import type { Gym, Load, Session } from '../types';
import { WorkoutFinishedError, finishWorkout, logSet, startPlanDay } from '../workouts';
import { freedPictures, fullPhoneCases, watchPictures } from './fullPhone';

const PLAN = 'five-day-split';
const MONDAY = new Date(2026, 10, 9, 9).getTime();
const FIRST: IntakeAnswers = { goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, experience: '3y', days: 5, minutes: 75, place: 'full', equipmentFor: 'full', equipment: presetEquipment('full') };
const REDO: IntakeAnswers = { ...FIRST, days: 4, minutes: 45, units: { ...FIRST.units!, weight: 'kg' } };
const built = generate(generatorInputOf(REDO));
if (!built.ok) throw new Error(built.reason);
const raw = built.plan as unknown as Record<string, unknown>;
const trim = trimDay(planById(PLAN)!.days[2]!, { budget: 45, profileOf: (id, name) => profileFor(id, name) }).trim!;

let n = 0;
let db: AnyGymDB;
let gym: Gym;
let s: Session;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-plan-quota-${n++}`);
  await db.open();
  gym = await ensureFirstGym(db);
  await saveIntake(FIRST, db, 1000);
  await choosePlan(PLAN, db, 1000);
  gym = (await db.gyms.get(gym.id))!;
  watchPictures();
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});
const place = async () => (await db.planState.toArray())[0];
const profile = async () => {
  const all = await db.profile.toArray();
  expect(all).toHaveLength(1);
  return all[0]!;
};
const finish = async () => {
  await logSet({ id: 'a', sessionId: s.id, exerciseId: s.exerciseIds![0]!, reps: 8, load: { kind: 'bodyweight', unit: 'lb', total: 0 } as Load }, db);
  await finishWorkout(s.id, db, 9000);
};
const start = async () => {
  await setNextDay(2, db);
  s = await startPlanDay(gym.id, PLAN, 2, db, 2000);
};

fullPhoneCases(() => db, [
  {
    what: 'The first plan',
    ready: async () => {
      await db.planState.clear();
      return () => choosePlan(PLAN, db, 5);
    },
    full: (d) => d.planState,
    on: 'creating',
    saved: async () => expect(await place()).toMatchObject({ planId: PLAN, nextDayIndex: 0 }),
  },
  { what: 'Use this plan', ready: async () => () => choosePlanUndoable('beginner-full-body-3-day', db, 5), full: (d) => d.planState, on: 'updating', saved: async () => expect(await place()).toMatchObject({ planId: 'beginner-full-body-3-day' }) },
  {
    what: 'Undo of Use this plan',
    ready: async () => {
      const r = await choosePlanUndoable('beginner-full-body-3-day', db, 5);
      return () => undoChoosePlan(r.state, r.previous, db);
    },
    full: (d) => d.planState,
    on: 'updating',
    saved: async () => expect(await place()).toMatchObject({ planId: PLAN }),
  },
  { what: 'Change day', ready: async () => () => setNextDay(3, db), full: (d) => d.planState, on: 'updating', saved: async () => expect(await place()).toMatchObject({ nextDayIndex: 3, chosenDayIndex: 3 }) },
  {
    what: 'Rebuild the week',
    ready: async () => {
      await setNextDay(3, db);
      return () => rebuildWeek(db);
    },
    full: (d) => d.planState,
    on: 'updating',
    saved: async () => {
      expect(await place()).toMatchObject({ nextDayIndex: 0, doneDays: [] });
      expect((await place())!.chosenDayIndex).toBeUndefined();
    },
  },
  {
    what: 'Undo of Rebuild the week',
    ready: async () => {
      await setNextDay(3, db);
      const r = await rebuildWeek(db);
      return () => undoRebuildWeek(r!, db);
    },
    full: (d) => d.planState,
    on: 'updating',
    saved: async () => expect(await place()).toMatchObject({ nextDayIndex: 3, chosenDayIndex: 3 }),
  },
  {
    what: "The finish screen's next day",
    ready: async () => {
      await start();
      await finish();
      return () => setFinishNextDay(s.id, 4, db);
    },
    full: (d) => d.planState,
    on: 'updating',
    saved: async () => expect(await place()).toMatchObject({ nextDayIndex: 4, chosenDayIndex: 4 }),
  },
  { what: "The week's question closed", ready: async () => () => dismissWeeklySchedule('2026-11-09', db), full: (d) => d.profile, on: 'updating', saved: async () => expect(await profile()).toMatchObject({ weeklyScheduleClosedWeek: '2026-11-09' }) },
  { what: "This week's days", ready: async () => () => saveWeeklySchedule(['mon', 'thu'], MONDAY, db), full: (d) => d.profile, on: 'updating', saved: async () => expect(await profile()).toMatchObject({ weeklySchedule: { weekdays: ['mon', 'thu'], answeredAt: MONDAY } }) },
  { what: 'Same days each week', ready: async () => () => saveFixedWeekdays(['mon', 'tue', 'wed', 'thu', 'fri'], db), full: (d) => d.profile, on: 'updating', saved: async () => expect(await profile()).toMatchObject({ intake: { scheduleStyle: 'fixed', weekdays: ['mon', 'tue', 'wed', 'thu', 'fri'] } }) },
  {
    what: 'A shorter workout',
    ready: async () => {
      await start();
      return () => setWorkoutTrim(s.id, 45, trim, db);
    },
    full: (d) => d.gyms,
    on: 'updating',
    saved: async () => {
      expect(await db.sessions.get(s.id)).toMatchObject({ timeBudgetMin: 45, trim, exerciseIds: s.exerciseIds!.filter((id) => !trim.drop.includes(id)) });
      expect((await db.gyms.get(gym.id))!.timeBudgetMin).toBe(45);
    },
  },
  {
    what: 'Undo of a shorter workout',
    ready: async () => {
      await start();
      const r = await setWorkoutTrim(s.id, 45, trim, db);
      return () => undoWorkoutTrim(s.id, r, db);
    },
    full: (d) => d.gyms,
    on: 'updating',
    saved: async () => {
      expect(await db.sessions.toArray()).toEqual([s]);
      expect((await db.gyms.get(gym.id))!.timeBudgetMin).toBeUndefined();
    },
  },
  { what: 'The minutes kept for the gym', ready: async () => () => rememberBudget(gym.id, 60, db), full: (d) => d.gyms, on: 'updating', saved: async () => expect((await db.gyms.get(gym.id))!.timeBudgetMin).toBe(60) },
  { what: 'A built plan', ready: async () => () => saveGeneratedPlan(raw, db, 5), full: (d) => d.plans, on: 'creating', saved: async () => expect((await db.plans.toArray()).map((p) => [p.id, p.createdAt])).toEqual([[raw.id, 5]]) },
  { what: 'The name', ready: async () => () => setProfileName(' Sam ', db), full: (d) => d.profile, on: 'updating', saved: async () => expect(await profile()).toMatchObject({ name: 'Sam', intake: { name: 'Sam' } }) },
  { what: 'The rest default', ready: async () => () => setRestDefault(120, db), full: (d) => d.profile, on: 'updating', saved: async () => expect(await profile()).toMatchObject({ restDefaultSec: 120 }) },
  { what: 'km and cm', ready: async () => () => setProfileUnits({ distanceUnit: 'km', measureUnit: 'cm' }, db), full: (d) => d.profile, on: 'updating', saved: async () => expect(await profile()).toMatchObject({ distanceUnit: 'km', measureUnit: 'cm', intake: { units: { distance: 'km', measure: 'cm' } } }) },
  {
    what: 'The answers, with the unit and the gym (its own writes inside)',
    ready: async () => () => saveIntake({ ...REDO, place: 'hotel', equipmentFor: 'hotel', equipment: presetEquipment('hotel') }, db, 2000),
    full: (d) => d.gyms,
    on: 'updating',
    saved: async () => {
      expect((await profile()).intake).toMatchObject({ days: 4, place: 'hotel' });
      expect(await db.gyms.toArray()).toMatchObject([{ unit: 'kg', place: 'hotel', equipment: presetEquipment('hotel') }]);
    },
  },
  {
    what: 'The answers with a gym from a backup',
    ready: async () => () => saveIntake({ ...FIRST, days: 3, place: 'hotel' }, db, 2000, { keepGym: true }),
    full: (d) => d.profile,
    on: 'updating',
    saved: async () => {
      expect((await profile()).intake).toMatchObject({ days: 3, place: 'full' });
      expect((await profile()).intake).not.toHaveProperty('gymKept');
      expect(await db.gyms.toArray()).toEqual([gym]);
    },
  },
  {
    what: 'A redo of the questions (all of it in one write)',
    ready: async () => () => commitRedo({ answers: REDO, start: FIRST, planId: raw.id as string, generated: raw }, db, 2000),
    full: (d) => d.planState,
    on: 'updating',
    saved: async () => {
      expect((await profile()).intake).toMatchObject({ days: 4 });
      expect((await db.gyms.toArray()).map((g) => g.unit)).toEqual(['kg']);
      expect((await db.plans.toArray()).map((p) => p.id)).toEqual([raw.id]);
      expect(await place()).toMatchObject({ planId: raw.id });
    },
  },
  {
    what: 'Undo of an import',
    ready: async () => {
      const r = await writeImport([{ hash: 'h', exerciseId: 'row', sets: [{ kind: 'work', reps: 8, uncertain: false }] }], gym.id, [{ exerciseId: 'row', loadType: 'stack' }], db);
      return () => undoImport(r, db);
    },
    full: (d) => d.exerciseSettings,
    on: 'deleting',
    saved: async () => expect([await db.sessions.count(), await db.sets.count(), await db.exerciseSettings.count()]).toEqual([0, 0, 0]),
  },
  { what: 'Never show it', ready: async () => () => recordNever('row', db), full: (d) => d.profile, on: 'updating', saved: async () => expect((await profile()).dislikes).toEqual({ never: ['row'] }) },
  { what: "Quick's cards shown", ready: async () => () => recordShown(['plan'], db, { prev: ['focus'], at: 7 }), full: (d) => d.profile, on: 'updating', saved: async () => expect((await profile()).quickIdeas).toEqual({ shown: ['plan'], prev: ['focus'], at: 7 }) },
  { what: "Quick's minutes", ready: async () => () => recordQuickMinutes(15, db), full: (d) => d.profile, on: 'updating', saved: async () => expect((await profile()).quickIdeas).toEqual({ minutes: 15 }) },
  { what: 'A left swipe', ready: async () => () => recordLeft('row', 'w1', db), full: (d) => d.profile, on: 'updating', saved: async () => expect((await profile()).dislikes).toEqual({ soft: { row: 1 }, lefts: { row: ['w1'] } }) },
]);

describe('a refusal is not a full phone: at once, nothing freed', () => {
  it('a finished workout is not shortened; the next day of a workout in progress is not changed', async () => {
    await start();
    await expect(setFinishNextDay(s.id, 1, db)).rejects.toBeInstanceOf(NextDayRefusedError);
    await finish();
    await expect(setWorkoutTrim(s.id, 45, trim, db)).rejects.toBeInstanceOf(WorkoutFinishedError);
    expect(freedPictures()).toEqual([]);
  });
});
