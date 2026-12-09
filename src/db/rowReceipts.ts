// A workout's Log set evidence (split from screens/workout/rowLog.ts, PLAN SV1): the committed
// writes (sets and submission receipts), the cancellations "Finish without it" stored, and the
// pending write journal. Read only. PLAN SV2: receiptOf is the one reading of a write's evidence.
import { db as defaultDb, type AnyGymDB } from './schema';
import { LOG_CANCEL_PREFIX } from './workoutKeys';
import { payloadFp, UNKNOWN_FP } from '../lib/submission';
import type { JournalEntry, Submission, WorkoutSet } from './types';
import type { Committed } from '../lib/setTable';

/** What one committed Log set write saved (PLAN 2.0l, SV2): its revision, payload and lineage. */
export type Receipt = { rev: number | undefined; fp?: string; ancestors?: string[] };

const setFp = (set: WorkoutSet | undefined): string | undefined =>
  set?.load ? payloadFp({ ...(set.reps !== undefined ? { reps: set.reps } : {}), ...(set.seconds !== undefined ? { seconds: set.seconds } : {}), load: set.load, kind: set.kind, failure: !!set.failure }) : undefined;

/**
 * The evidence for one set id, inside the caller's transaction when it has one (sets, submissions,
 * tombstones). A receipt from before 2.0l (PLAN 3.2b): what the set holds now stands for what was
 * saved; deleted since (PLAN 3.2c): its tombstone, else UNKNOWN_FP (never a revision match alone).
 * PLAN SV2: a set saved without a receipt (logged before 1.7h, or put back from a backup) stands for
 * its own payload; with no load it proves nothing (no fp). null: nothing committed under the id.
 */
export async function receiptOf(id: string, db: AnyGymDB = defaultDb, known?: Submission): Promise<Receipt | null> {
  const sub = known ?? (await db.submissions.get(id));
  if (!sub) {
    const set = await db.sets.get(id);
    if (!set) return null;
    const fp = setFp(set);
    return { rev: undefined, ...(fp !== undefined ? { fp } : {}) };
  }
  const ancestors = Array.isArray(sub.ancestors) ? sub.ancestors.filter((a): a is string => typeof a === 'string') : [];
  const fp = sub.fp ?? setFp((await db.sets.get(sub.id)) ?? (await db.tombstones.get(sub.id))?.set) ?? UNKNOWN_FP;
  return { rev: sub.rev, fp, ...(ancestors.length ? { ancestors } : {}) };
}

/** Every committed Log set write of a workout: its submissions, and any set logged without one. */
export async function committedOf(sessionId: string, db: AnyGymDB = defaultDb): Promise<Committed> {
  return db.transaction('r', db.sets, db.submissions, db.tombstones, async () => {
    const out = new Map<string, number | undefined>();
    const fps = new Map<string, string>();
    const lineage = new Map<string, string[]>();
    const add = (id: string, r: Receipt) => {
      out.set(id, r.rev);
      if (r.fp !== undefined) fps.set(id, r.fp);
      if (r.ancestors) lineage.set(id, r.ancestors);
    };
    const subs = await db.submissions.where('sessionId').equals(sessionId).toArray();
    const receipted = new Set(subs.map((s) => s.id));
    for (const set of await db.sets.where('sessionId').equals(sessionId).toArray()) {
      if (receipted.has(set.id)) continue;
      const fp = setFp(set);
      add(set.id, { rev: undefined, ...(fp !== undefined ? { fp } : {}) });
    }
    for (const sub of subs) add(sub.id, (await receiptOf(sub.id, db, sub))!);
    return committedMap(out, fps, lineage);
  });
}

/** A Committed map with what each write saved (PLAN 2.0l) and the lineage of its row (PLAN SV2). */
export const committedMap = (revs: Map<string, number | undefined>, fps: ReadonlyMap<string, string>, ancestors: ReadonlyMap<string, readonly string[]> = new Map()): Committed => Object.assign(revs, { fps, ancestors });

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
