// The stored shape of the drafts (split from drafts.ts, PLAN SV2, without behavior change): the
// anygym-drafts key, the blob type, the phone's localStorage, and the one parser and validator every
// reader of the blob uses (drafts.ts and its durable merge, db/discard.ts, db/workoutReopen.ts).
import type { Load } from '../db/types';
import type { Draft } from './draftTypes';

/** The localStorage key drafts live under (mirrored to IndexedDB by durable.ts, as a db.kv row). */
export const DRAFTS_KEY = 'anygym-drafts';

/** Every stored draft: sessionId → exerciseId → draft (the shape of the anygym-drafts blob). */
export type DraftsBlob = Record<string, Record<string, Draft>>;

export type Store = Record<string, Record<string, Draft>>;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const storage = (): StorageLike | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const PICK_KINDS: readonly string[] = ['barbell', 'dumbbell_each', 'single', 'stack', 'plate_machine', 'bodyweight', 'timed'];

/** A stored value that is a complete draft (also used for the IndexedDB journal, PLAN 1.7i). */
export const isDraft = (v: unknown): v is Draft => validDraft(v);

export function validDraft(v: unknown): v is Draft {
  if (!v || typeof v !== 'object') return false;
  const d = v as Record<string, unknown>;
  if (typeof d.id !== 'string' || !d.id) return false;
  if (d.load !== null && (typeof d.load !== 'object' || !isNum((d.load as Load).total))) return false;
  if (d.plates !== undefined && !(Array.isArray(d.plates) && d.plates.every(isNum))) return false;
  if (d.reps !== undefined && !isNum(d.reps)) return false;
  if (d.unit !== undefined && d.unit !== 'lb' && d.unit !== 'kg') return false;
  if (d.rev !== undefined && !isNum(d.rev)) return false;
  if (d.submitted !== undefined && !isNum(d.submitted)) return false;
  if (d.op !== undefined && typeof d.op !== 'string') return false;
  if (d.gymId !== undefined && typeof d.gymId !== 'string') return false;
  if (d.seconds !== undefined && !isNum(d.seconds)) return false;
  if (d.type !== undefined && !['normal', 'warmup', 'drop', 'failure'].includes(d.type as string)) return false;
  if (d.pickKind !== undefined && !PICK_KINDS.includes(d.pickKind as string)) return false;
  if (d.watch !== undefined) {
    const w = d.watch as Record<string, unknown>;
    if (!w || typeof w !== 'object' || !isNum(w.accumulated) || !(w.startedAt === null || isNum(w.startedAt))) return false;
  }
  return true;
}

/** The stored drafts value as an object (an unreadable one holds none). */
export function parseStore(value: string | null | undefined): Store {
  try {
    const v = JSON.parse(value ?? '{}') as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Store) : {};
  } catch {
    return {};
  }
}
