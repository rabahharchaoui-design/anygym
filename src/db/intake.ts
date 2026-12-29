// The intake funnel's storage (SPEC 14, PLAN 3.3). The answers live on the profile row (additive
// fields, no new store); the durable "intake done" flag is profile.intakeDoneAt, mirrored in
// localStorage so the first paint already knows. An existing user (a profile, a workout or a plan
// in use) never sees the funnel open by itself; Settings can always open it again.
import { getActiveGym } from './bootstrap';
import { equipmentPreset } from './gyms';
import { setGymUnit } from './equipment';
import { ownRack, withDumbbells } from './gymUnitAnswers';
import { db as defaultDb, type AnyGymDB } from './schema';
import type { DumbbellRange, EquipmentId, Gym, GymType, Profile } from './types';
import { GYM_TYPE_OF, sanitizeAnswers, type DistanceUnit, type IntakeAnswers, type MeasureUnit, type UnitsAnswer } from '../lib/intake/funnel';
import type { PlaceAnswer } from '../lib/intake/options';
import { gymAnswers, withKeptGym } from '../lib/intake/keptGym';
import { writeFreeingRoom } from './writeFreeingRoom';

export const INTAKE_DONE_KEY = 'anygym.intakeDone';
export const INTAKE_DRAFT_KEY = 'anygym.intakeDraft';
export const INTAKE_REDO_DRAFT_KEY = 'anygym.intakeRedoDraft';
/** Issue 21: the gym came from a backup that left the questions open (kv; gone with the first intake's draft). */
const GYM_RESTORED_KEY = 'anygym.intakeGymRestored';

/** This phone already knows the intake is done (or the user existed before it). */
export function intakeDoneHere(): boolean {
  try {
    return localStorage.getItem(INTAKE_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markIntakeDoneHere(): void {
  try {
    localStorage.setItem(INTAKE_DONE_KEY, '1');
  } catch {
    // Private mode: the profile row still says it.
  }
}

/** The one profile row (the oldest, if an old copy ever made two). */
export async function getProfile(db: AnyGymDB = defaultDb): Promise<Profile | undefined> {
  const all = await db.profile.toArray();
  return all.sort((a, b) => a.createdAt - b.createdAt)[0];
}

/**
 * True only for a brand new user: no profile row, no workout (logged or imported) and no plan in
 * use. Anyone else is an existing user, and the local flag is set so the check is not repeated.
 */
export async function needsIntake(db: AnyGymDB = defaultDb): Promise<boolean> {
  const fresh = await db.transaction('r', db.profile, db.sessions, db.planState, async () => {
    if ((await db.profile.count()) > 0) return false;
    if ((await db.sessions.count()) > 0) return false;
    return (await db.planState.count()) === 0;
  });
  if (!fresh) markIntakeDoneHere();
  return fresh;
}

const GYM_NAMES: Record<PlaceAnswer, string> = { full: 'My Gym', hotel: 'Hotel gym', home: 'Home', outdoors: 'Outdoors', mix: 'My Gym' };
const DEFAULT_GYM_NAME = 'My Gym';

/**
 * Typed, else the gym's own range at the same place (custom ones survive), else the SPEC 3 preset, else none. Never invented.
 * `switched`: a redo changed the unit, so the same place has what the switch gave it (setGymUnit): maybe no rack, until it is asked.
 */
function dumbbellRangeFor(gym: Gym, type: GymType, equipment: readonly EquipmentId[], answers: IntakeAnswers, samePlace: boolean, switched: boolean): DumbbellRange | null {
  if (!equipment.includes('dumbbells')) return null;
  if (answers.dumbbellRange) return answers.dumbbellRange;
  if (samePlace && (gym.dumbbellRange || gym.rackAside || switched)) return gym.dumbbellRange ?? gym.rackAside ?? null;
  return equipmentPreset(type, gym.unit).dumbbellRange;
}

/** PLAN G1b: the person answered the equipment step (not skipped, not filled from the place alone). */
export const equipmentAnswered = (a: IntakeAnswers): boolean => !!a.place && a.equipment !== undefined && !a.skipped?.includes('equipment');

const sameList = (a: readonly string[] = [], b: readonly string[] = []) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export type SaveIntakeOptions = {
  /**
   * The answers this run started from (a redo's hydrated answers, or what the reveal saved last).
   * Default: the answers saved on the profile. A gym only changes where the answers differ from it.
   */
  start?: IntakeAnswers;
  /** Issue 21: the gym came from a backup: a first intake never writes to it, and its place, kit and unit are the answers. */
  keepGym?: boolean;
};

/**
 * Saves the answers on the profile (merged into the existing row, never replacing other fields)
 * and sets the intake done. A gym is never changed by answers that merely repeat what was there:
 * the unit goes through setGymUnit (the Settings path) only when the user changed the toggle, and
 * place and equipment apply only when changed and only while no workout was ever logged at the
 * gym. On a first intake there is nothing to compare with, so the unused first gym is set up.
 */
export async function saveIntake(input: IntakeAnswers, db: AnyGymDB = defaultDb, now = Date.now(), opts: SaveIntakeOptions = {}): Promise<Profile> {
  const profile = await writeFreeingRoom(db, [db.profile, db.gyms, db.sessions, db.sets, db.tombstones], async () => {
    // Fresh on each try: a second one never starts from answers the first one changed.
    let answers = sanitizeAnswers(input);
    const existing = await getProfile(db);
    const baseline = opts.start ?? (existing?.intake ? sanitizeAnswers(existing.intake) : undefined);
    const gyms = await db.gyms.orderBy('createdAt').toArray();
    const active: Gym | undefined = gyms.find((g) => g.isActive) ?? gyms[0];
    if (active && opts.keepGym) answers = withKeptGym(answers, active);
    // Draft only.
    for (const key of ['skipRestFrom', 'entered', 'gymKept'] as const) delete answers[key];
    const unit = answers.units?.weight ?? existing?.defaultUnit ?? active?.unit ?? 'lb';
    const next: Profile = {
      ...(existing ?? { id: 'me', createdAt: now }),
      defaultUnit: unit,
      intake: answers,
      intakeDoneAt: now,
    };
    if (answers.name) next.name = answers.name;
    // Skipped on purpose: the old name goes too (the passport never shows a discarded name).
    else if (answers.skipped?.includes('name')) delete next.name;
    if (answers.goal) next.goal = answers.goal;
    if (answers.experience) next.level = answers.experience;
    if (answers.days) next.daysPerWeek = answers.days;
    if (answers.units) {
      next.distanceUnit = answers.units.distance;
      next.measureUnit = answers.units.measure;
    }
    await db.profile.put(next);

    if (active && !opts.keepGym) {
      let gym = active;
      const used = (await db.sessions.where('gymId').equals(gym.id).count()) > 0;
      const unitAsked = answers.units && (baseline?.units ? answers.units.weight !== baseline.units.weight : !used);
      if (answers.units && unitAsked && gym.unit !== answers.units.weight) gym = await setGymUnit(gym.id, answers.units.weight, db);
      const switched = gym.unit !== active.unit;
      const kitAsked = !baseline || baseline.place !== answers.place || !sameList(baseline.equipment, answers.equipment) || !sameJson(baseline.dumbbellRange, answers.dumbbellRange);
      if (!used && answers.place && kitAsked) {
        const type = GYM_TYPE_OF[answers.place];
        const equipment = answers.equipment ?? equipmentPreset(type, gym.unit).equipment;
        // Only a place known before (answered, or the gym's own) can have changed. None known: a rack the
        // person gave stays, the app's own guess makes way for this place's.
        const before = baseline?.place ?? gym.place;
        const moved = before !== undefined && before !== answers.place;
        const samePlace = before === undefined ? ownRack(gym) : !moved;
        const next: Gym = {
          ...withDumbbells(gym, equipment.includes('dumbbells')),
          type,
          // TF1 decision 13: the place said here is kept, so a redo can tell outdoors from a bodyweight room.
          place: answers.place,
          name: gym.name === DEFAULT_GYM_NAME ? GYM_NAMES[answers.place] : gym.name,
          equipment: [...equipment],
          dumbbellRange: dumbbellRangeFor(gym, type, equipment, answers, samePlace, switched),
        };
        // Another place: the weights kept for the other unit were the old one's.
        if (moved) {
          delete next.otherUnit;
          delete next.rackAside;
        }
        delete next.rackDoubt;
        // PLAN G1b: the equipment step answered is the gym's equipment confirmed; skipped (the
        // place's preset used), it is a guess, so it stays (or becomes) unconfirmed and Today asks.
        if (equipmentAnswered(answers) && !(switched && equipment.includes('dumbbells') && !next.dumbbellRange)) next.equipmentCheckedAt = now;
        else delete next.equipmentCheckedAt;
        await db.gyms.put(next);
      }
    }
    return next;
  });
  markIntakeDoneHere();
  // The draft stays until the user leaves the reveal (clearIntakeDraft), so a reload comes back to it.
  return profile;
}

export function intakeDraftHere(): boolean {
  try {
    return localStorage.getItem(INTAKE_DRAFT_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * The draft is written to localStorage (sync, for the first paint) and always to IndexedDB kv, so it
 * survives where localStorage throws or lost a late write, as the workout drafts do. Never throws.
 */
export async function writeIntakeDraft(text: string, db: AnyGymDB = defaultDb, redo = false): Promise<void> {
  const draftKey = redo ? INTAKE_REDO_DRAFT_KEY : INTAKE_DRAFT_KEY;
  try {
    localStorage.setItem(draftKey, text);
  } catch {
    // Blocked or full: kv keeps it.
  }
  await db.kv.put({ key: draftKey, value: text, at: Date.now() }).catch(() => undefined);
}

/** A redo's draft that cannot be read rejects: taken for "no draft", the redo would start over and write over it. */
export async function readIntakeDraft(db: AnyGymDB = defaultDb, redo = false): Promise<string | null> {
  const draftKey = redo ? INTAKE_REDO_DRAFT_KEY : INTAKE_DRAFT_KEY;
  try {
    const v = localStorage.getItem(draftKey);
    if (v !== null) return v;
  } catch {
    // Blocked: kv has it.
  }
  const row = await db.kv.get(draftKey).catch((error: unknown) => (redo ? Promise.reject(error) : undefined));
  return row?.value ?? null;
}

export async function clearIntakeDraft(db: AnyGymDB = defaultDb, redo = false): Promise<void> {
  const draftKey = redo ? INTAKE_REDO_DRAFT_KEY : INTAKE_DRAFT_KEY;
  try {
    localStorage.removeItem(draftKey);
  } catch {
    // Nothing to clear.
  }
  await db.kv.delete(draftKey).catch(() => undefined);
  if (!redo) await db.kv.delete(GYM_RESTORED_KEY).catch(() => undefined);
}

export const gymWasRestored = async (db: AnyGymDB = defaultDb): Promise<boolean> => !!(await db.kv.get(GYM_RESTORED_KEY).catch(() => undefined));

/** The gym in use, when it came from a backup that left the questions open: they never ask about it (lib/intake/keptGym.ts). */
export const keptGym = async (db: AnyGymDB = defaultDb): Promise<Gym | undefined> => ((await gymWasRestored(db)) ? getActiveGym(db) : undefined);

/**
 * Issue 21: what a restore does to a first intake left open, as part of the restore itself, so an app
 * killed at any moment never reopens the questions the backup answered.
 * `settle` runs last inside the restore's transaction (kv is in it). `putBack` after a rollback: kv
 * kept the draft, only its localStorage copy is written again.
 */
export function intakeAcrossRestore(tables: { profile: unknown[]; sessions: unknown[]; planState: unknown[]; gyms: unknown[] }, db: AnyGymDB) {
  // The same rule as needsIntake.
  const answered = tables.profile.length + tables.sessions.length + tables.planState.length > 0;
  let draft: string | null = null;
  return {
    async settle(replaced: boolean): Promise<void> {
      if (replaced && !answered && tables.gyms.length) await db.kv.put({ key: GYM_RESTORED_KEY, value: '1', at: Date.now() });
      else if (replaced) await db.kv.delete(GYM_RESTORED_KEY);
      if (!answered) return;
      await db.kv.delete(INTAKE_DRAFT_KEY);
      try {
        draft ??= localStorage.getItem(INTAKE_DRAFT_KEY);
        localStorage.removeItem(INTAKE_DRAFT_KEY);
      } catch {
        // Blocked storage: the draft was only ever in kv.
      }
    },
    putBack(): void {
      try {
        if (draft !== null) localStorage.setItem(INTAKE_DRAFT_KEY, draft);
      } catch {
        // kv still has it.
      }
    },
  };
}

/**
 * A fresh user who left mid funnel or on the reveal (a reload, an app kill) goes back to it, never
 * to Today with no plan chosen. Only while nothing has started: with a plan or a workout the draft
 * is old news and is cleared, so it can never pull a real user back into the funnel.
 */
export async function intakeToResume(db: AnyGymDB = defaultDb): Promise<boolean> {
  if ((await readIntakeDraft(db)) === null) return false;
  const started = await db.transaction('r', db.sessions, db.planState, async () => (await db.sessions.count()) > 0 || (await db.planState.count()) > 0);
  if (started) await clearIntakeDraft(db);
  return !started;
}

/** A redo's starting answers and the gym they were read from (none: no gym on the phone). */
export type RedoStart = { answers: IntakeAnswers; gymId?: string };

/**
 * What a redo starts from (Settings → Answer the questions again, Schedule, Focus areas): the saved
 * answers, with what can have changed since read from where it lives now: the units from the active
 * gym and the profile, the body from this phone's preference (`current`), and (TF1 decision 13) the
 * place, equipment and dumbbell range from the gym that is active now, never the gym the old answers
 * were saved with. A gym that does not say its place leaves the place unanswered (gymPlace.ts).
 */
export async function redoStart(current: Pick<UnitsAnswer, 'distance' | 'measure' | 'body'>, db: AnyGymDB = defaultDb): Promise<RedoStart> {
  const p = await getProfile(db);
  const gym = await getActiveGym(db);
  const saved = p?.intake ? sanitizeAnswers(p.intake) : {};
  const answers: IntakeAnswers = {
    ...saved,
    units: {
      weight: gym?.unit ?? p?.defaultUnit ?? 'lb',
      distance: p?.distanceUnit ?? saved.units?.distance ?? current.distance,
      measure: p?.measureUnit ?? saved.units?.measure ?? current.measure,
      ...(current.body ? { body: current.body } : {}),
    },
  };
  delete answers.dumbbellRange;
  if (!gym) return { answers };
  delete answers.place;
  return { answers: { ...answers, ...gymAnswers(gym) }, gymId: gym.id };
}

export const redoAnswers = async (current: Pick<UnitsAnswer, 'distance' | 'measure' | 'body'>, db: AnyGymDB = defaultDb): Promise<IntakeAnswers> => (await redoStart(current, db)).answers;

/**
 * Settings → My profile: distance and body measurement units, changeable any time (PLAN 3.3). The
 * intake's saved units follow, so answering the questions again starts from the same choice.
 */
export async function setProfileUnits(patch: { distanceUnit?: DistanceUnit; measureUnit?: MeasureUnit }, db: AnyGymDB = defaultDb, now = Date.now()): Promise<Profile> {
  return writeFreeingRoom(db, [db.profile, db.gyms], async () => {
    const existing = await getProfile(db);
    const gyms = await db.gyms.orderBy('createdAt').toArray();
    const unit = (gyms.find((g) => g.isActive) ?? gyms[0])?.unit ?? 'lb';
    const next: Profile = { ...(existing ?? { id: 'me', createdAt: now, defaultUnit: unit }), ...patch };
    const units = existing?.intake?.units;
    if (units && existing?.intake) {
      next.intake = {
        ...existing.intake,
        units: { ...units, ...(patch.distanceUnit ? { distance: patch.distanceUnit } : {}), ...(patch.measureUnit ? { measure: patch.measureUnit } : {}) },
      };
    }
    await db.profile.put(next);
    return next;
  });
}
