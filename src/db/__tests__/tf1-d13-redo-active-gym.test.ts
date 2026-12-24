import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { makeGym } from '../gyms';
import { addGym } from '../gymList';
import { ensureFirstGym } from '../bootstrap';
import { redoAnswers, redoStart, saveIntake } from '../intake';
import { choosePlan } from '../planState';
import { saveGeneratedPlan } from '../savedPlans';
import { generate } from '../../data/generator';
import { generatorInputOf } from '../../lib/intake/yourPlan';
import type { IntakeAnswers } from '../../lib/intake/funnel';
import { draftFor, draftText } from '../../lib/intake/redoDraft';

// The owner's decision 13 (Dec 20): redoing the questions, or changing focus, rebuilds from the gym
// that is active now (its equipment, its place), not the gym saved with the older answers. A
// no-equipment gym keeps its place unsaid unless it was recorded (review Dec 21: never 'outdoors' for it).

let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-tf1-d13-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const UNITS = { distance: 'mi', measure: 'in' } as const;
const US = { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' } as const;
const oldAnswers: IntakeAnswers = { goal: 'muscle', units: US, place: 'full', equipmentFor: 'full', equipment: ['barbell_rack', 'dumbbells'], dumbbellRange: { min: 5, max: 100, step: 5 } };

/** The answers were saved at a full gym; then the person switched to `next`. */
async function switchedTo(next: Parameters<typeof addGym>[0] | ReturnType<typeof makeGym>) {
  const first = await ensureFirstGym(db);
  await saveIntake(oldAnswers, db);
  await db.gyms.update(first.id, { isActive: false });
  const gym = 'preset' in next ? await addGym(next, db) : (await db.gyms.add(next), next);
  await db.gyms.update(gym.id, { isActive: true });
  return (await db.gyms.get(gym.id))!;
}

describe('decision 13: a redo starts from the active gym', () => {
  it('takes the place, equipment and rack of the active home gym, never the old full gym', async () => {
    const gym = await switchedTo({ preset: 'home', name: 'Flat', unit: 'kg', equipment: ['resistance_bands', 'dumbbells'], dumbbellRange: { min: 2, max: 20, step: 2 } });
    const start = await redoStart(UNITS, db);
    expect(start.gymId).toBe(gym.id);
    expect(start.answers).toMatchObject({ goal: 'muscle', place: 'home', equipmentFor: 'home', dumbbellRange: { min: 2, max: 20, step: 2 } });
    expect([...start.answers.equipment!].sort()).toEqual(['dumbbells', 'resistance_bands']);
    expect(start.answers.units?.weight).toBe('kg');
    // The rebuild (focus change included) uses exactly that kit.
    const kit = generatorInputOf({ ...start.answers, focusPicks: ['chest'] }).gym;
    expect([...kit.equipment].sort()).toEqual(['dumbbells', 'resistance_bands']);
    expect(kit.dumbbellRange).toEqual({ min: 2, max: 20, step: 2 });
  });

  it('an outdoors gym made with + New gym is outdoors', async () => {
    await switchedTo({ preset: 'outdoors', name: 'Park', unit: 'lb', equipment: ['pull_up_bar'], dumbbellRange: null });
    const a = await redoAnswers(UNITS, db);
    expect(a.place).toBe('outdoors');
    expect(a.equipment).toEqual(['pull_up_bar']);
    expect(a.dumbbellRange).toBeUndefined();
  });

  it('a No equipment gym is never called outdoors: the place stays unanswered', async () => {
    await switchedTo({ preset: 'none', name: 'Room', unit: 'lb', equipment: [], dumbbellRange: null });
    const a = await redoAnswers(UNITS, db);
    expect(a.place).toBeUndefined();
    // Only what the kit was given for (never shown): answering Outdoors keeps the gym's kit.
    expect(a.equipmentFor).toBe('outdoors');
    expect(a.equipment).toEqual([]);
  });

  it('an older type none gym with no recorded place, even with old answers saying outdoors, stays unanswered', async () => {
    const first = await ensureFirstGym(db);
    await saveIntake({ ...oldAnswers, place: 'outdoors', equipmentFor: 'outdoors', equipment: [] }, db);
    await db.gyms.update(first.id, { isActive: false });
    const older = makeGym({ name: 'Older', type: 'none', unit: 'lb', isActive: true }, 5);
    await db.gyms.add(older);
    expect((await redoAnswers(UNITS, db)).place).toBeUndefined();
  });

  it('a recorded place that does not match the gym kind (an old or odd row) is ignored', async () => {
    const gym = await switchedTo({ preset: 'none', name: 'Room', unit: 'lb', equipment: [], dumbbellRange: null });
    await db.gyms.update(gym.id, { place: 'full' });
    expect((await redoAnswers(UNITS, db)).place).toBeUndefined();
    await db.gyms.update(gym.id, { place: 'nowhere' as never });
    expect((await redoAnswers(UNITS, db)).place).toBeUndefined();
  });

  it('the intake records the place it set up, so mix and outdoors come back as said', async () => {
    const gym = await ensureFirstGym(db);
    await saveIntake({ ...oldAnswers, place: 'mix', equipmentFor: 'mix' }, db);
    expect((await db.gyms.get(gym.id))!.place).toBe('mix');
    expect((await redoAnswers(UNITS, db)).place).toBe('mix');
  });

  it('an older full gym with no recorded place leaves the place unanswered (it may have been Mix of everything)', async () => {
    const gym = makeGym({ name: 'Club', type: 'full', unit: 'lb', isActive: true }, 1);
    await db.gyms.add(gym);
    const a = await redoAnswers(UNITS, db);
    expect(a.place).toBeUndefined();
    expect(a.equipment).toEqual(gym.equipment);
  });

  it('a full gym with dumbbells but no rack keeps its dumbbells and gets no made up rack', async () => {
    const gym = makeGym({ name: 'Club', type: 'full', unit: 'lb', isActive: true }, 1);
    gym.dumbbellRange = null;
    await db.gyms.add(gym);
    const a = await redoAnswers(UNITS, db);
    expect(a.equipment).toContain('dumbbells');
    expect(a.dumbbellRange).toBeUndefined();
  });

  it('opening a redo and saving answers that only repeat the active gym changes neither the gym nor any plan', async () => {
    const gym = await switchedTo({ preset: 'home', name: 'Flat', unit: 'lb', equipment: ['resistance_bands'], dumbbellRange: null });
    const r = generate(generatorInputOf({ ...oldAnswers, days: 3, experience: '3y' }));
    if (!r.ok) throw new Error(r.reason);
    const mine = await saveGeneratedPlan(r.plan as unknown as Record<string, unknown>, db, 10);
    const state = await choosePlan(mine.id, db, 10);
    const start = await redoStart(UNITS, db);
    // The reveal saves the answers as it opens (focus changed), compared with the redo's start.
    await saveIntake({ ...start.answers, focusPicks: ['chest'] }, db, 20, { start: start.answers });
    expect(await db.gyms.get(gym.id)).toEqual(gym);
    expect(await db.planState.get('active')).toEqual(state);
    expect((await db.plans.toArray()).map((p) => p.id)).toEqual([mine.id]);
  });

  // Round 2 (tester, Dec 24): a draft kept on the reveal at the same gym, the gym edited after.
  it('a stale draft at the same gym never writes its old kit over a later edit of the gym', async () => {
    const gym = await ensureFirstGym(db);
    await saveIntake({ ...oldAnswers, place: 'home', equipmentFor: 'home', equipment: ['dumbbells'], dumbbellRange: { min: 5, max: 50, step: 5 } }, db);
    // The redo opens and its draft is kept on the reveal with dumbbells and a rack picked.
    const first = await redoStart(UNITS, db);
    const kept = draftText({ step: 'reveal', answers: { ...first.answers, equipment: ['dumbbells', 'barbell_rack'] } }, undefined, first);
    // The gym is edited: bands and a pull up bar.
    await db.gyms.update(gym.id, { equipment: ['resistance_bands', 'pull_up_bar'], dumbbellRange: null });
    const edited = (await db.gyms.get(gym.id))!;
    // The redo opens again on that draft, and the reveal saves the answers as it opens.
    const again = await redoStart(UNITS, db);
    const draft = draftFor(kept, undefined, again)!;
    expect(draft.answers.equipment).toEqual(['resistance_bands', 'pull_up_bar']);
    await saveIntake(draft.answers, db, 50, { start: again.answers });
    expect(await db.gyms.get(gym.id)).toEqual(edited);
  });

  it('the same draft with the gym left as it was keeps the kit the person picked, and the reveal saves it (their answer)', async () => {
    const gym = await ensureFirstGym(db);
    await saveIntake({ ...oldAnswers, place: 'home', equipmentFor: 'home', equipment: ['dumbbells'], dumbbellRange: { min: 5, max: 50, step: 5 } }, db);
    const first = await redoStart(UNITS, db);
    const kept = draftText({ step: 'reveal', answers: { ...first.answers, equipment: ['dumbbells', 'kettlebells'] } }, undefined, first);
    const again = await redoStart(UNITS, db);
    const draft = draftFor(kept, undefined, again)!;
    expect(draft.answers.equipment).toEqual(['dumbbells', 'kettlebells']);
    await saveIntake(draft.answers, db, 50, { start: again.answers });
    expect((await db.gyms.get(gym.id))!.equipment).toEqual(['dumbbells', 'kettlebells']);
  });
});
