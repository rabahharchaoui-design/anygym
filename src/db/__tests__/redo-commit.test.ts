import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnyGymDB } from '../schema';
import { ensureFirstGym } from '../bootstrap';
import { redoStart, saveIntake } from '../intake';
import { choosePlan } from '../planState';
import { commitRedo } from '../redoCommit';
import { generate } from '../../data/generator';
import { presetEquipment, type IntakeAnswers } from '../../lib/intake/funnel';
import { generatorInputOf } from '../../lib/intake/yourPlan';

// Redoing the questions writes nothing until "Use this plan" (seen Dec 26: the gym was already in kg
// after a redo left without a plan). The tap writes the answers, the gym and the plan together, or none.
let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-redo-commit-${n++}`);
  await db.open();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

const FIRST: IntakeAnswers = { goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, experience: '3y', days: 5, minutes: 75, place: 'full', equipmentFor: 'full', equipment: presetEquipment('full') };
const dump = async () => Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()] as const)));

async function changedRedo() {
  await ensureFirstGym(db);
  await saveIntake(FIRST, db, 1000);
  await choosePlan('five-day-split', db, 1000);
  const start = await redoStart({ distance: 'mi', measure: 'in' }, db);
  const answers: IntakeAnswers = { ...start.answers, days: 4, minutes: 45, units: { ...start.answers.units!, weight: 'kg' }, place: 'hotel', equipmentFor: 'hotel', equipment: presetEquipment('hotel') };
  delete answers.dumbbellRange;
  const r = generate(generatorInputOf(answers));
  if (!r.ok) throw new Error(r.reason);
  return { start, answers, raw: r.plan as unknown as Record<string, unknown>, id: r.plan.id };
}

describe('commitRedo', () => {
  it('writes the answers, the unit, the gym and the plan', async () => {
    const { start, answers, raw, id } = await changedRedo();
    const r = await commitRedo({ answers, start: start.answers, planId: id, generated: raw }, db, 2000);
    expect(r).toMatchObject({ changed: true, state: { planId: id }, previous: { planId: 'five-day-split' } });
    const [gym] = await db.gyms.toArray();
    expect(gym).toMatchObject({ unit: 'kg', type: 'hotel', place: 'hotel', equipment: presetEquipment('hotel') });
    expect((await db.profile.toArray())[0]!.intake).toMatchObject({ days: 4, place: 'hotel' });
    expect((await db.plans.toArray()).map((p) => p.id)).toEqual([id]);
    expect((await db.planState.get('active'))!.planId).toBe(id);
  });

  it('a write that fails leaves every table as it was', async () => {
    const { start, answers, raw, id } = await changedRedo();
    const before = await dump();
    vi.spyOn(db.planState, 'put').mockRejectedValue(new Error('disk full'));
    await expect(commitRedo({ answers, start: start.answers, planId: id, generated: raw }, db, 2000)).rejects.toThrow('disk full');
    expect(await dump()).toEqual(before);
  });

  it('with no plan to use (Done) it saves the answers and leaves the plan in use alone', async () => {
    const { start, answers } = await changedRedo();
    expect(await commitRedo({ answers, start: start.answers }, db, 2000)).toBeNull();
    expect((await db.planState.get('active'))!.planId).toBe('five-day-split');
    expect((await db.gyms.toArray())[0]!.unit).toBe('kg');
    expect(await db.plans.count()).toBe(0);
  });
});
