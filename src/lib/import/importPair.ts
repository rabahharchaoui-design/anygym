// The same imported workout under two hash formats (issue #29). Until Dec 13 an import's hash counted the
// set notes; today's does not. Two phones that imported one file, one with each build, hold one workout
// under two hashes. Pure. Nothing is guessed: what the file said is rebuilt from the stored row in every
// way the file could have said it, and only a rebuild that gives the row's own stored hash counts. From
// that proven content comes the hash the older build gave the very same workout. A row that cannot be
// proven (edited since, a name or reason the app does not store) has none and is treated as before.
import type { Load, SetKind, Unit } from '../../db/types';
import { add, heldWeightOf } from '../load';
import { currentHash, FILE_LOAD_TYPES, MARKED_UNSURE, NO_WEIGHT, notedHash, type FileLoadType, type ImportedSet, type SessionContent } from './anygymImportV1';

/** A stored imported workout, its sets in order. `names`: what the file may have called its exercise. */
export type StoredWorkout = {
  hash: string;
  fileName: string;
  names: readonly string[];
  sets: ReadonlyArray<{ kind: SetKind; reps?: number; load?: Load; note?: string; uncertain: boolean }>;
};

const perSide = (t: FileLoadType): boolean => t.endsWith('_per_side');

/** The number the file gave for this load; undefined: none, null: no file of this load type gives this load. */
function fileWeight(load: Load, t: FileLoadType): number | undefined | null {
  if (perSide(t)) return load.perSide && (load.kind === 'plate_machine') === (t === 'plate_machine_per_side') ? add(...load.perSide) : null;
  if (load.kind === 'bodyweight') return t === 'bodyweight' || t === 'unknown' ? load.added : null;
  const kinds: Partial<Record<FileLoadType, Load['kind']>> = { dumbbell_each: 'dumbbell_each', single_weight: 'single', held_weight: 'single', fixed_bar_total: 'single', stack: 'stack' };
  if (t !== 'unknown' && kinds[t] !== load.kind) return null;
  return heldWeightOf(load) ?? (load.kind === 'stack' ? load.stackValue : undefined) ?? null;
}

/** The file's sets as this load type, unit and way of writing plates would give the stored ones; null: they cannot. */
function fileSets(w: StoredWorkout, t: FileLoadType, unit: Unit, listed: boolean): ImportedSet[] | null {
  const out: ImportedSet[] = [];
  for (const x of w.sets) {
    if (x.reps === undefined) return null;
    const weight = x.load ? fileWeight(x.load, t) : undefined;
    if (weight === null) return null;
    const set: ImportedSet = { kind: x.kind, reps: x.reps, unit: x.load?.unit ?? unit, loadType: t, uncertain: x.uncertain };
    if (weight !== undefined) set.weight = weight;
    if (listed && x.load?.perSide) set.plates = [...x.load.perSide];
    if (x.note) set.note = x.note;
    if (x.uncertain) set.reason = weight === undefined ? NO_WEIGHT : MARKED_UNSURE;
    out.push(set);
  }
  return out;
}

function* contents(w: StoredWorkout): Generator<SessionContent> {
  for (const t of FILE_LOAD_TYPES) {
    for (const u of ['lb', 'kg'] as const) {
      for (const listed of perSide(t) ? [false, true] : [false]) {
        const s = fileSets(w, t, u, listed);
        if (s) for (const p of new Set([w.fileName, ...w.names])) yield { p, n: w.fileName, t, u, s };
      }
    }
  }
}

const notesOf = (w: Pick<StoredWorkout, 'sets'>): string => JSON.stringify(w.sets.map((x) => x.note ?? null));

/**
 * The older hash of one of a phone's imported workouts stored under today's: undefined when it has no
 * set note (both formats then write the same kind of hash, and one hash can name two workouts), or when
 * it is not proven. The older build counted equal workouts by their notes too, so every equal workout
 * before this one must be here, under today's format, to know which one this is.
 */
function olderHash(w: StoredWorkout, all: ReadonlyMap<string, StoredWorkout>): string | undefined {
  if (!w.sets.some((x) => x.note)) return undefined;
  for (const c of contents(w)) {
    let sameNotes = 0;
    for (let o = 0; ; o++) {
      const hash = currentHash(c, o);
      if (hash === w.hash) {
        // Equal ones here under both formats: which is which is not known.
        for (let i = 0; i <= o; i++) if (all.has(notedHash(c, i))) return undefined;
        return notedHash(c, sameNotes);
      }
      const earlier = all.get(hash);
      if (!earlier) break;
      if (notesOf(earlier) === notesOf(w)) sameNotes += 1;
    }
  }
  return undefined;
}

/** Equal for one workout imported on two phones (their loads may differ: each gym has its own bar weights). */
const looks = (w: StoredWorkout): string => JSON.stringify([w.fileName, w.sets.map((x) => [x.kind, x.reps, x.note])]);

/**
 * The older hash of each of one side's workouts that provably has one, by its stored hash. Only those
 * that look like one of the `other` side's are worked out (a long history has thousands of sets).
 */
export function olderHashes(workouts: readonly StoredWorkout[], other: readonly StoredWorkout[]): Map<string, string> {
  const all = new Map(workouts.map((w) => [w.hash, w]));
  const seen = new Set(other.filter((w) => !all.has(w.hash)).map(looks));
  const out = new Map<string, string>();
  for (const w of workouts) {
    const older = seen.has(looks(w)) ? olderHash(w, all) : undefined;
    if (older) out.set(w.hash, older);
  }
  return out;
}
