// Issue 19, round 2: the reads around the automatic swaps bring Go easy on and the never list with them (the profile is
// inside each transaction), at Start, at a gym switch mid workout and its Undo, and for the coach's variation.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { easyRule } from '../../data/order';
import { PLANS } from '../../data/plans';
import { loadAt } from '../../lib/load';
import { coachData } from '../coachData';
import { makeGym } from '../gyms';
import { previewGymSwitch, switchGym, undoGymSwitch } from '../gymSwitch';
import { AnyGymDB } from '../schema';
import type { Gym } from '../types';
import { startPlanDay } from '../workoutStart';

const PLAN = PLANS.find((p) => p.id === 'five-day-split')!;
const DAY = PLAN.days.findIndex((d) => d.blocks.some((b) => b.items.some((i) => i.exerciseId === 'barbell-back-squat')));
const out = easyRule(['knees'])!;

let db: AnyGymDB;
let full: Gym;
let away: Gym;
const person = (easyOn?: ['knees']) => db.profile.put({ id: 'me', createdAt: 1, defaultUnit: 'lb', intakeDoneAt: 1, intake: { experience: '1_2y', ...(easyOn ? { easyOn } : {}) } });
beforeEach(async () => {
  db = new AnyGymDB(`easy-auto-${Math.random()}`);
  await db.open();
  full = makeGym({ name: 'Home', type: 'full', unit: 'lb', isActive: true }, 1);
  away = { ...makeGym({ name: 'Away', type: 'hotel', unit: 'lb' }, 2), equipment: ['dumbbells'], dumbbellRange: { min: 5, max: 50, step: 5 } };
  await db.gyms.bulkAdd([full, away]);
});
afterEach(() => db.delete());
const squatRow = (s: { swaps?: { slot: string; current: string }[] } | undefined) => s?.swaps?.find((x) => x.slot === 'barbell-back-squat')?.current;

describe('automatic swaps read Go easy on', () => {
  it.each([[undefined, 'Dumbbell_Squat'], [['knees'], 'Bodyweight_Squat']] as [['knees'] | undefined, string][])('Start at a dumbbells only gym, %j', async (easyOn, to) => {
    await person(easyOn);
    expect(squatRow(await startPlanDay(away.id, PLAN.id, DAY, db, 1000))).toBe(to);
  });

  it('a gym switch mid workout: the preview, the write and Undo', async () => {
    await person(['knees']);
    const s = await startPlanDay(full.id, PLAN.id, DAY, db, 1000);
    // The plan's own squat is the person's plan: a gym that has its gear keeps it.
    expect(s.exerciseIds).toContain('barbell-back-squat');
    const preview = await previewGymSwitch(away.id, db);
    expect(preview.workout!.changes).toContainEqual({ kind: 'swap', from: 'barbell-back-squat', to: 'Bodyweight_Squat', reason: 'no barbell here' });
    expect(preview.workout!.changes.flatMap((c) => (c.kind === 'swap' ? [c.to] : [])).filter(out)).toEqual([]);
    const receipt = await switchGym(away.id, preview.workout!.fp, db, 1100);
    expect(squatRow(await db.sessions.get(s.id))).toBe('Bodyweight_Squat');
    await undoGymSwitch(receipt, db);
    expect((await db.sessions.get(s.id))!.exerciseIds).toEqual(s.exerciseIds);
  });

  // The intake's list and a move hidden on a card since are one list.
  it.each([['intake', { intake: { experience: '1_2y', never: ['Dumbbell_Squat'] } }], ['a hidden card', { dislikes: { never: ['Dumbbell_Squat'] } }]])('the never list from %s: Start, the gym switch and its Undo', async (_, said) => {
    await db.profile.put({ id: 'me', createdAt: 1, defaultUnit: 'lb', intakeDoneAt: 1, ...said } as never);
    const s = await startPlanDay(full.id, PLAN.id, DAY, db, 1000);
    const preview = await previewGymSwitch(away.id, db);
    expect(preview.workout!.changes).toContainEqual({ kind: 'swap', from: 'barbell-back-squat', to: 'Bodyweight_Squat', reason: 'no barbell here' });
    expect(preview.workout!.changes).toContainEqual({ kind: 'noFit', id: 'angled-machine-leg-press', reason: "no leg press, and what fits is already in today's list or on your never list" });
    const receipt = await switchGym(away.id, preview.workout!.fp, db, 1100);
    const moved = (await db.sessions.get(s.id))!;
    expect(squatRow(moved)).toBe('Bodyweight_Squat');
    expect(moved.exerciseIds).not.toContain('Dumbbell_Squat');
    await undoGymSwitch(receipt, db);
    expect((await db.sessions.get(s.id))!.exerciseIds).toEqual(s.exerciseIds);
    await db.sessions.delete(s.id);
    const there = await startPlanDay(away.id, PLAN.id, DAY, db, 1200);
    expect(there.exerciseIds).toEqual(moved.exerciseIds);
  });

  it.each([[undefined, 'front-squat'], [['knees'], 'leg-press']] as [['knees'] | undefined, string][])("the coach's variation of a back squat, %j", async (easyOn, to) => {
    await person(easyOn);
    const now = Date.now();
    await db.planState.put({ id: 'active', planId: PLAN.id, startedAt: 1, weekIndex: 0, nextDayIndex: DAY, doneDays: [] });
    await db.sessions.add({ id: 'w', gymId: full.id, startedAt: now - 86_400_000, endedAt: now - 82_800_000, imported: false, exerciseIds: ['barbell-back-squat'] });
    const load = loadAt('barbell', 135, { unit: 'lb', base: 45, plates: [45, 25, 10, 5, 2.5], collars: 'none', dumbbellRange: null, stackStep: 5 })!;
    await db.sets.add({ id: 'w0', sessionId: 'w', exerciseId: 'barbell-back-squat', order: 0, kind: 'work', reps: 8, load, uncertain: false });
    const data = await coachData(now, db);
    expect(data.lifts.find((l) => l.exerciseId === 'barbell-back-squat')?.variation?.id).toBe(to);
  });

  it.each([[undefined, 'Single-Leg_Leg_Extension'], [['knees'], undefined]] as [['knees'] | undefined, string | undefined][])("the coach's variation of a leg extension is never another one with sore knees, %j", async (easyOn, to) => {
    await person(easyOn);
    const now = Date.now();
    const id = 'machine-seated-leg-extension';
    const at = PLAN.days.findIndex((d) => d.blocks.some((b) => b.items.some((i) => i.exerciseId === id)));
    await db.planState.put({ id: 'active', planId: PLAN.id, startedAt: 1, weekIndex: 0, nextDayIndex: at, doneDays: [] });
    await db.sessions.add({ id: 'w', gymId: full.id, startedAt: now - 86_400_000, endedAt: now - 82_800_000, imported: false, exerciseIds: [id] });
    const load = loadAt('stack', 50, { unit: 'lb', base: 0, plates: [], collars: 'none', dumbbellRange: null, stackStep: 5 })!;
    await db.sets.add({ id: 'w0', sessionId: 'w', exerciseId: id, order: 0, kind: 'work', reps: 8, load, uncertain: false });
    const lift = (await coachData(now, db)).lifts.find((l) => l.exerciseId === id);
    expect(lift).toBeDefined();
    expect(lift!.variation?.id).toBe(to);
  });

  it.each([
    [{ intake: { experience: '1_2y', never: ['front-squat'] } }, 'barbell-back-squat', 'barbell', 'Smith_Machine_Squat'],
    [{ dislikes: { never: ['front-squat'] } }, 'barbell-back-squat', 'barbell', 'Smith_Machine_Squat'],
    // What the name covers goes with it: nothing else is a leg extension.
    [{ intake: { experience: '1_2y', never: ['leg-extension'] } }, 'machine-seated-leg-extension', 'stack', undefined],
  ] as const)("the coach's variation keeps to the never list, %j", async (said, id, kind, to) => {
    await db.profile.put({ id: 'me', createdAt: 1, defaultUnit: 'lb', intakeDoneAt: 1, ...said } as never);
    const now = Date.now();
    const at = PLAN.days.findIndex((d) => d.blocks.some((b) => b.items.some((i) => i.exerciseId === id)));
    await db.planState.put({ id: 'active', planId: PLAN.id, startedAt: 1, weekIndex: 0, nextDayIndex: at, doneDays: [] });
    await db.sessions.add({ id: 'w', gymId: full.id, startedAt: now - 86_400_000, endedAt: now - 82_800_000, imported: false, exerciseIds: [id] });
    const load = loadAt(kind, kind === 'stack' ? 50 : 135, { unit: 'lb', base: kind === 'stack' ? 0 : 45, plates: [45, 25, 10, 5, 2.5], collars: 'none', dumbbellRange: null, stackStep: 5 })!;
    await db.sets.add({ id: 'w0', sessionId: 'w', exerciseId: id, order: 0, kind: 'work', reps: 8, load, uncertain: false });
    const lift = (await coachData(now, db)).lifts.find((l) => l.exerciseId === id);
    expect(lift).toBeDefined();
    expect(lift!.variation?.id).toBe(to);
  });
});
