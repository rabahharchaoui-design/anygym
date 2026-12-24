import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { saveGeneratedPlan, savedPlanRows } from '../savedPlans';

const savedPlanIds = async (db: AnyGymDB) => (await savedPlanRows(db)).map((r) => r.id);
import { choosePlan } from '../planState';
import { setAlwaysUse } from '../swaps';
import { generate } from '../../data/generator';
import { planById } from '../../data/plans';
import { equipmentPreset } from '../gyms';
import { ANY_GYM } from '../types';

// The owner's decision 8 (Dec 20): a saved generated plan stays selectable in Plans after a curated
// pick. The list is read from the plans table, so a plan that dropped off the list before (the row
// was always kept) comes back; nothing is deleted, nothing is duplicated.

let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-tf1-d8-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const full = equipmentPreset('full', 'lb');
const built = (days: number) => {
  const r = generate({ goals: ['muscle'], experience: '3y', days, minutes: 60, gym: { equipment: full.equipment, dumbbellRange: full.dumbbellRange }, place: 'full' });
  if (!r.ok) throw new Error(r.reason);
  return r.plan as unknown as Record<string, unknown>;
};

describe('decision 8: saved generated plans after a curated pick', () => {
  it('lists the generated plan while a curated plan is in use, and it can be made active again whole', async () => {
    const mine = await saveGeneratedPlan(built(4), db, 1000);
    await choosePlan(mine.id, db, 1000);
    const slot = mine.days[0]!.blocks.find((b) => !b.warmup)!.items[0]!.exerciseId;
    await setAlwaysUse(slot, mine.id, 'push_up', db);
    const days = JSON.stringify(planById(mine.id)!.days);

    await choosePlan('five-day-split', db, 2000);
    expect(await savedPlanIds(db)).toEqual([mine.id]);

    const back = await choosePlan(mine.id, db, 3000);
    expect(back.planId).toBe(mine.id);
    expect(JSON.stringify(planById(mine.id)!.days)).toBe(days);
    // Its swap is kept under its own id.
    expect((await db.exerciseSettings.get([slot, ANY_GYM]))?.alwaysUse?.[mine.id]).toBe('push_up');
    // Nothing deleted, nothing copied.
    expect(await db.plans.count()).toBe(1);
  });

  it('every saved generated plan, newest first, each once', async () => {
    const a = await saveGeneratedPlan(built(3), db, 1000);
    const b = await saveGeneratedPlan(built(4), db, 2000);
    await saveGeneratedPlan(built(3), db, 3000);
    expect(await savedPlanIds(db)).toEqual([b.id, a.id]);
    // Round 2: with the day each was saved, for its row.
    expect(await savedPlanRows(db)).toEqual([{ id: b.id, createdAt: 2000 }, { id: a.id, createdAt: 1000 }]);
  });

  it('a phone that lost the plan from the list gets it back from its saved row (never a made up plan)', async () => {
    const raw = built(4);
    await db.plans.add({ id: raw.id as string, name: raw.name as string, source: 'generated', createdAt: 5, definition: raw });
    await db.plans.add({ id: 'old-curated-row', name: 'Old', source: 'curated', createdAt: 6 });
    await choosePlan('five-day-split', db, 10);
    expect(await savedPlanIds(db)).toEqual([raw.id]);
  });
});
