import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { loadSavedPlans, saveGeneratedPlan } from '../savedPlans';
import { exportBackup, restoreReplace } from '../backup';
import { parseBackup, serializeBackup } from '../../lib/backup';
import { easedPick } from '../../data/easedPlan';
import { generate } from '../../data/generator';
import { planById } from '../../data/plans';
import { choosePlan } from '../planState';
import { startPlanDay } from '../workouts';
import { makeGym } from '../gyms';
import { equipmentPreset } from '../gyms';

// PLAN 3.5: a generated plan is saved once, found by every screen, starts a workout, and comes back
// whole from a backup.

let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-saved-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const hotel = equipmentPreset('hotel', 'lb');
const built = (days: number) => {
  const r = generate({ goals: ['muscle'], experience: '1_2y', days, minutes: 45, gym: { equipment: hotel.equipment, dumbbellRange: hotel.dumbbellRange }, place: 'hotel' });
  if (!r.ok) throw new Error(r.reason);
  return r.plan as unknown as Record<string, unknown>;
};

describe('saved generated plans', () => {
  it('a second plan made around sore joints takes a number; the same answers stay one plan under the name it has', async () => {
    const eased = (never: string[]) => easedPick({ place: 'home', equipment: [], experience: '1_2y', days: 5, minutes: 45, goals: ['muscle'], easyOn: ['knees'], never })!.raw;
    const first = await saveGeneratedPlan(eased([]), db, 1);
    const second = await saveGeneratedPlan(eased(['Pushups']), db, 2);
    const third = await saveGeneratedPlan(eased(['elbow-plank']), db, 3);
    expect([first, second, third].map((p) => p.name)).toEqual(['No Equipment 3 Day, easy on knees', 'No Equipment 3 Day, easy on knees 2', 'No Equipment 3 Day, easy on knees 3']);
    expect((await saveGeneratedPlan(eased(['Pushups']), db, 4)).name).toBe('No Equipment 3 Day, easy on knees 2');
    expect(planById(second.id)?.name).toBe('No Equipment 3 Day, easy on knees 2');
    const rows = await db.plans.toArray();
    expect(rows).toHaveLength(3);
    for (const r of rows) expect((r.definition as { name: string }).name).toBe(r.name);
  });

  it('saves once, registers, and Day 1 starts a workout with its exercises', async () => {
    const raw = built(4);
    const plan = await saveGeneratedPlan(raw, db, 1000);
    await saveGeneratedPlan(raw, db, 2000);
    const rows = await db.plans.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: plan.id, source: 'generated', createdAt: 1000 });
    expect(planById(plan.id)?.days).toHaveLength(4);
    const gym = makeGym({ name: 'Hotel', type: 'hotel', unit: 'lb', isActive: true });
    await db.gyms.add(gym);
    await choosePlan(plan.id, db);
    const s = await startPlanDay(gym.id, plan.id, 0, db);
    expect(s.planId).toBe(plan.id);
    expect(s.exerciseIds?.length ?? 0).toBeGreaterThanOrEqual(3);
  });

  it('refuses a definition the app cannot run (and writes nothing)', async () => {
    await expect(saveGeneratedPlan({ id: 'mine-bad', days: [{ n: 1, name: 'x', blocks: [{ type: 'single', exercise: 'Nope', id: 'Nope', sets: 3 }] }] }, db)).rejects.toThrow();
    await expect(saveGeneratedPlan({ ...built(3), id: 'five-day-split' }, db)).rejects.toThrow();
    expect(await db.plans.count()).toBe(0);
  });

  it('comes back from a backup with its definition, and loads at start', async () => {
    const raw = built(2);
    const plan = await saveGeneratedPlan(raw, db);
    await choosePlan(plan.id, db);
    const text = serializeBackup(await exportBackup(db));
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const other = new AnyGymDB(`anygym-saved-other-${n++}`);
    await other.open();
    try {
      await restoreReplace(parsed.backup, other);
      expect((await other.plans.get(plan.id))?.definition).toEqual(raw);
      expect(await loadSavedPlans(other)).toBe(1);
      expect((await other.planState.get('active'))?.planId).toBe(plan.id);
    } finally {
      await other.delete();
    }
  });

  // PLAN 3.6d (audit A1): an exercise this phone does not know may be a move approved on the phone
  // that made the file, so it no longer refuses the whole backup. The plan is restored as it was and
  // the registry says it cannot load here (Today: one line with Try again); the workouts all come back.
  it('a backup with a plan this phone cannot run restores, and the plan is reported, not dropped', async () => {
    const plan = await saveGeneratedPlan(built(3), db);
    const backup = await exportBackup(db);
    const text = serializeBackup(backup).replace('"blocks":[', '"blocks":[{"type":"single","exercise":"Made up","id":"Made_Up"},');
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { registryStatus } = await import('../planRegistry');
    await restoreReplace(parsed.backup, db);
    expect((await db.plans.get(plan.id))?.definition).toEqual(parsed.backup.tables.plans[0]!.definition);
    expect(registryStatus()).toEqual({ state: 'failed', missing: 1 });
  });

  it('a backup whose plan definition has a day with nothing in it is refused', async () => {
    await saveGeneratedPlan(built(3), db);
    const backup = await exportBackup(db);
    (backup.tables.plans[0]!.definition as { days: Array<{ blocks: unknown[] }> }).days[1]!.blocks = [];
    const text = serializeBackup(backup);
    expect(parseBackup(text).ok).toBe(false);
  });
});
