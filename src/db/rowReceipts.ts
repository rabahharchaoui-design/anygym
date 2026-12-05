// A workout's Log set evidence (split from screens/workout/rowLog.ts, PLAN SV1): the committed
// writes (sets and submission receipts), the cancellations "Finish without it" stored, and the
// pending write journal. Read only.
import { db as defaultDb, type AnyGymDB } from './schema';
import { LOG_CANCEL_PREFIX } from './workoutKeys';
import { payloadFp, UNKNOWN_FP } from '../lib/submission';
import type { JournalEntry } from './types';
import type { Committed } from '../lib/setTable';

/** Every committed Log set write of a workout: its submissions, and any set logged without one. */
export async function committedOf(sessionId: string, db: AnyGymDB = defaultDb): Promise<Committed> {
  return db.transaction('r', db.sets, db.submissions, db.tombstones, async () => {
    const out = new Map<string, number | undefined>();
    const fps = new Map<string, string>();
    for (const s of await db.sets.where('sessionId').equals(sessionId).primaryKeys()) out.set(String(s), undefined);
    for (const sub of await db.submissions.where('sessionId').equals(sessionId).toArray()) {
      out.set(sub.id, sub.rev);
      if (sub.fp !== undefined) fps.set(sub.id, sub.fp);
      else {
        // A receipt from before 2.0l (PLAN 3.2b): what the set holds now stands for what was saved.
        // Deleted since (PLAN 3.2c): its tombstone, else nothing known (UNKNOWN_FP), never a revision match alone.
        const set = (await db.sets.get(sub.id)) ?? (await db.tombstones.get(sub.id))?.set;
        if (!set?.load) fps.set(sub.id, UNKNOWN_FP);
        else fps.set(sub.id, payloadFp({ ...(set.reps !== undefined ? { reps: set.reps } : {}), ...(set.seconds !== undefined ? { seconds: set.seconds } : {}), load: set.load, kind: set.kind, failure: !!set.failure }));
      }
    }
    return committedMap(out, fps);
  });
}

/** A Committed map with what each receipt saved (PLAN 2.0l). */
export const committedMap = (revs: Map<string, number | undefined>, fps: ReadonlyMap<string, string>): Committed => Object.assign(revs, { fps });

export const cancelKey = (sessionId: string, id: string) => `${LOG_CANCEL_PREFIX}${sessionId}:${id}`;

/** The draft ids of this workout whose failed Log the user gave up (PLAN 3.2b), durable in IndexedDB. */
export async function cancelledOf(sessionId: string, db: AnyGymDB = defaultDb): Promise<Set<string>> {
  const prefix = cancelKey(sessionId, '');
  return new Set((await db.kv.where('key').startsWith(prefix).primaryKeys()).map((k) => String(k).slice(prefix.length)));
}

/** The pending write journal of a workout (entries whose write has not committed yet). */
export async function journalOf(sessionId: string, db: AnyGymDB = defaultDb): Promise<JournalEntry[]> {
  // Changes to logged sets (PLAN 2.0c, db/mutations.ts) share the table but are not rows.
  return db.journal.where('sessionId').equals(sessionId).filter((j) => !j.mutation).toArray();
}
