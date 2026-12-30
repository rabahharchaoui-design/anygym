// The gyms list (PLAN 3.9, SPEC 3 and 19): add, rename, equipment, delete with Undo. Every write is
// one transaction. A new gym starts with its preset's equipment and the SPEC 5.3 defaults only; the
// first use prompts stay. Saved data is never rewritten: a gym with workouts cannot be deleted.
import { makeGym } from './gyms';
import { withDumbbells } from './gymUnitAnswers';
import { db as defaultDb, type AnyGymDB } from './schema';
import { EQUIPMENT_IDS, type DumbbellRange, type EquipmentId, type ExerciseSetting, type Gym, type Unit } from './types';
import { cleanGymName, presetById, type GymPresetId } from '../lib/gymPresets';
import { validDumbbellRange } from '../lib/load';
import { writeFreeingRoom } from './writeFreeingRoom';

/**
 * PLAN 3.5j: `equipment` and `dumbbellRange`, what the user tapped in + New gym (equipment missing:
 * the preset's). PLAN G1b: the rack is never the preset's; missing, or without dumbbells: no rack.
 */
export type NewGym = { preset: GymPresetId; name: string; city?: string; unit: Unit; equipment?: readonly EquipmentId[]; dumbbellRange?: DumbbellRange | null };

/** Adds a gym (not active yet: switching is its own step, so it can be previewed). */
export async function addGym(input: NewGym, db: AnyGymDB = defaultDb, now = Date.now()): Promise<Gym> {
  const preset = presetById(input.preset);
  const name = cleanGymName(input.name) || preset.label;
  const city = input.city ? cleanGymName(input.city) : '';
  const gym = makeGym({ name, type: preset.type, unit: input.unit, ...(city ? { city } : {}) }, now);
  // PLAN G1: + New gym asks what the place has, so a gym made here is already confirmed.
  gym.equipmentCheckedAt = now;
  // TF1 decision 13: the card picked says where it is; No equipment says nothing about where.
  if (input.preset !== 'none') gym.place = input.preset;
  if (input.equipment) {
    const on = new Set(input.equipment);
    gym.equipment = EQUIPMENT_IDS.filter((id) => on.has(id));
    if (!on.has('dumbbells')) gym.dumbbellRange = null;
  }
  // PLAN G1b: the rack is only ever the one typed in the form (never the kind's typical rack): the
  // gym is confirmed at once, so a guessed rack would be saved as fact. Not typed: no rack.
  const rack = gym.equipment.includes('dumbbells') ? (input.dumbbellRange ?? null) : null;
  if (rack && !validDumbbellRange(rack)) throw new Error('Invalid dumbbell range');
  gym.dumbbellRange = rack ? { ...rack } : null;
  await writeFreeingRoom(db, [db.gyms], () => db.gyms.add(gym));
  return gym;
}

/** A new name and city. An empty name keeps the old one; an empty city removes it. */
export async function setGymDetails(gymId: string, patch: { name?: string; city?: string }, db: AnyGymDB = defaultDb): Promise<Gym> {
  return writeFreeingRoom(db, [db.gyms], async () => {
    const gym = await db.gyms.get(gymId);
    if (!gym) throw new Error('Gym not found');
    const next: Gym = { ...gym };
    if (patch.name !== undefined) next.name = cleanGymName(patch.name) || gym.name;
    if (patch.city !== undefined) {
      const city = cleanGymName(patch.city);
      if (city) next.city = city;
      else delete next.city;
    }
    await db.gyms.put(next);
    return next;
  });
}

const sameRack = (a: DumbbellRange | null | undefined, b: DumbbellRange | null | undefined) => a?.min === b?.min && a?.max === b?.max && a?.step === b?.step;

/**
 * What the gym has (the SPEC 3 picker). The dumbbell range is kept with the dumbbells: `range`
 * undefined keeps the saved one, null clears it. Without dumbbells there is no range (the rack is put
 * aside and comes back with them, gymUnitAnswers.ts). `rangeUnit`:
 * the unit the range was typed in; when the gym's unit changed since (another tab, weights audit 5),
 * the range is not saved (null: no rack until typed again), so 50 lb is never kept as 50 kg.
 */
export async function setGymEquipment(gymId: string, equipment: readonly EquipmentId[], range?: DumbbellRange | null, db: AnyGymDB = defaultDb, rangeUnit?: Unit): Promise<Gym> {
  const on = new Set(equipment);
  const list = EQUIPMENT_IDS.filter((id) => on.has(id));
  if (range && !validDumbbellRange(range)) throw new Error('Invalid dumbbell range');
  return writeFreeingRoom(db, [db.gyms], async () => {
    const gym = await db.gyms.get(gymId);
    if (!gym) throw new Error('Gym not found');
    const next: Gym = { ...withDumbbells(gym, on.has('dumbbells')), equipment: list };
    if (range !== undefined && on.has('dumbbells')) {
      next.dumbbellRange = range && rangeUnit && rangeUnit !== gym.unit ? null : range;
      if (!sameRack(next.dumbbellRange, gym.dumbbellRange ?? gym.rackAside)) delete next.rackDoubt;
    }
    await db.gyms.put(next);
    return next;
  });
}

/**
 * A workout was logged at this gym (finished, imported or in progress), or a set was lifted there in
 * a workout that moved on to another gym. Reads the sets only when no workout says so.
 */
export async function gymInUse(gymId: string, db: AnyGymDB = defaultDb): Promise<boolean> {
  return db.transaction('r', db.sessions, db.sets, async () => {
    if ((await db.sessions.where('gymId').equals(gymId).count()) > 0) return true;
    return (await db.sets.filter((s) => s.gymId === gymId).count()) > 0;
  });
}

export class GymInUseError extends Error {
  constructor() {
    super('Workouts were logged at this gym');
    this.name = 'GymInUseError';
  }
}

export class LastGymError extends Error {
  constructor() {
    super('The only gym');
    this.name = 'LastGymError';
  }
}

/** What Undo puts back: the gym as it was, its own machine answers, and which gym was active. */
export type GymDeleteReceipt = {
  gym: Gym;
  settings: ExerciseSetting[];
  activeAfter: string | null;
  /** Every other gym's active flag and lastUsedAt as they were before the delete (Undo reads only the lastUsedAt of the gym that took over). */
  others: Array<Pick<Gym, 'id' | 'isActive' | 'lastUsedAt'>>;
};

/**
 * Deletes a gym with no workouts, and its own machine answers. Never the last gym. When it was the
 * active one, the most recently used other gym takes over.
 */
export async function deleteGym(gymId: string, db: AnyGymDB = defaultDb): Promise<GymDeleteReceipt> {
  return writeFreeingRoom(db, [db.gyms, db.sessions, db.sets, db.exerciseSettings], async () => {
    const gym = await db.gyms.get(gymId);
    if (!gym) throw new Error('Gym not found');
    if (await gymInUse(gymId, db)) throw new GymInUseError();
    const others = (await db.gyms.toArray()).filter((g) => g.id !== gymId);
    if (!others.length) throw new LastGymError();
    const snapshot = others.map((g) => ({ id: g.id, isActive: g.isActive, ...(g.lastUsedAt !== undefined ? { lastUsedAt: g.lastUsedAt } : {}) }));
    const settings = await db.exerciseSettings.filter((x) => x.gymId === gymId).toArray();
    await db.exerciseSettings.bulkDelete(settings.map((s) => [s.exerciseId, s.gymId] as [string, string]));
    await db.gyms.delete(gymId);
    let activeAfter: string | null = others.find((g) => g.isActive)?.id ?? null;
    if (gym.isActive || !activeAfter) {
      const next = [...others].sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0) || a.createdAt - b.createdAt)[0]!;
      await db.gyms.put({ ...next, isActive: true });
      activeAfter = next.id;
    }
    return { gym, settings, activeAfter, others: snapshot };
  });
}

/**
 * Undo of deleteGym, one transaction: the gym and its answers are back. Issue #26: the other gyms are
 * judged as they are NOW, never written back from before the delete (another tab may have deleted or
 * switched since). A gym that was active takes the flag back only from the gym that took over for it
 * (whose lastUsedAt is then what it was too); a gym made active since stays the active one. So one gym
 * is active after every Undo.
 */
export async function undoDeleteGym(r: GymDeleteReceipt, db: AnyGymDB = defaultDb): Promise<void> {
  await writeFreeingRoom(db, [db.gyms, db.exerciseSettings], async () => {
    if (await db.gyms.get(r.gym.id)) return;
    const activeNow = await db.gyms.filter((g) => g.isActive).toArray();
    const takesBack = r.gym.isActive && activeNow.every((g) => g.id === r.activeAfter);
    if (takesBack) {
      for (const g of activeNow) {
        const next: Gym = { ...g, isActive: false };
        const before = r.others.find((o) => o.id === g.id)?.lastUsedAt;
        if (before === undefined) delete next.lastUsedAt;
        else next.lastUsedAt = before;
        await db.gyms.put(next);
      }
    }
    await db.gyms.add({ ...r.gym, isActive: takesBack || activeNow.length === 0 });
    if (r.settings.length) await db.exerciseSettings.bulkPut(r.settings);
  });
}
