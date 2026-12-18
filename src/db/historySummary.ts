// PLAN PERF1 (C): each finished workout's History row facts (its working set count and the proving
// sets its title reads, PLAN HT1), worked out once and kept per workout until one of its sets changes,
// so History's live read no longer walks every set of every workout each time it runs.
//
// What changed is told by Dexie itself, in the write's own commit ('storagemutated'): a set's id
// (an edit, a delete, an Undo) or its workout id (a new set, a set moved). A change it cannot pin to
// sets this cache knows (a range: a table cleared, a restore) drops the whole cache. A summary worked
// out while a write landed is not kept (the generation check), so it can never keep old sets.
import Dexie, { cmp, type IntervalTree, type ObservabilitySet } from 'dexie';
import { isWorkSet } from '../lib/workSets';
import type { LoggedWorkout } from '../lib/recovery';
import { provingLog } from './training';
import type { AnyGymDB } from './schema';
import type { Session, WorkoutSet } from './types';

export type RowFacts = { sets: number; logged: LoggedWorkout };

type Summary = RowFacts & { startedAt: number; setIds: string[] };
type Cache = { gen: number; bySession: Map<string, Summary>; owner: Map<string, string> };

const caches = new Map<string, Cache>();
const cacheOf = (name: string): Cache => {
  let c = caches.get(name);
  if (!c) caches.set(name, (c = { gen: 0, bySession: new Map(), owner: new Map() }));
  return c;
};

/** Single keys of an interval tree, or null when it holds a range (from ≠ to). */
function keysOf(tree: IntervalTree | undefined): unknown[] | null {
  const out: unknown[] = [];
  const walk = (node: unknown): boolean => {
    const n = node as { d?: number; from?: unknown; to?: unknown; l?: unknown; r?: unknown } | null;
    if (!n || !n.d) return true;
    if (cmp(n.from as never, n.to as never) !== 0) return false;
    out.push(n.from);
    return walk(n.l) && walk(n.r);
  };
  return walk(tree) ? out : null;
}

function forget(c: Cache, sessionId: string) {
  const s = c.bySession.get(sessionId);
  if (!s) return;
  for (const id of s.setIds) c.owner.delete(id);
  c.bySession.delete(sessionId);
}

/** Exported for the test: what one write's changed parts drop. */
export function onMutated(parts: ObservabilitySet): void {
  const all = (parts as { all?: unknown }).all;
  for (const [name, c] of caches) {
    const prefix = `idb://${name}/sets/`;
    const touched = all || Object.keys(parts).some((k) => k.startsWith(prefix));
    if (!touched) continue;
    c.gen++;
    const ids = all ? null : keysOf(parts[prefix]);
    const dels = all ? null : keysOf(parts[`${prefix}:dels`]);
    const sessions = all ? null : keysOf(parts[`${prefix}sessionId`]);
    if (!ids || !dels || !sessions) {
      c.bySession.clear();
      c.owner.clear();
      continue;
    }
    for (const id of [...ids, ...dels]) {
      const owner = c.owner.get(String(id));
      if (owner !== undefined) forget(c, owner);
    }
    for (const s of sessions) forget(c, String(s));
  }
}

let listening = false;

/** Drops every kept summary (a restore). */
export function dropHistorySummaries(): void {
  for (const c of caches.values()) {
    c.gen++;
    c.bySession.clear();
    c.owner.clear();
  }
}

/** TEST ONLY: how many workouts the last call worked out afresh. */
export const summaryStats = { fresh: 0 };

/** More workouts than this to work out: one read of every set beats one read per workout. */
const ONE_READ_FROM = 12;

/**
 * The row facts of each of `sessions` (finished workouts), from the kept summaries and fresh reads of
 * only the workouts not kept. Reads the sets table's size on every call, so a live query running this
 * is run again by any change to any set (that is what tells the kept summaries apart).
 */
export async function rowFacts(sessions: readonly Session[], db: AnyGymDB): Promise<Map<string, RowFacts>> {
  if (!listening) {
    listening = true;
    Dexie.on('storagemutated', onMutated);
  }
  const c = cacheOf(db.name);
  const gen = c.gen;
  await db.sets.count();
  const missing = sessions.filter((s) => c.bySession.get(s.id)?.startedAt !== s.startedAt);
  // Taken now: a write landing while this reads drops summaries, and the live query runs again anyway.
  const kept = new Map(sessions.flatMap((s) => (missing.includes(s) ? [] : [[s.id, c.bySession.get(s.id)!] as const])));
  const rows = new Map<string, WorkoutSet[]>(missing.map((s) => [s.id, []]));
  // Read in a transaction of its own: never an answer from Dexie's own query cache (a write that did
  // not go through Dexie, e.g. a test writing straight into IndexedDB, could leave that one behind),
  // and the whole table in one request rather than a cursor step per set.
  const keep = (set: WorkoutSet) => void rows.get(set.sessionId)?.push(set);
  if (missing.length >= ONE_READ_FROM) (await db.transaction('r', db.sets, () => db.sets.toArray())).forEach(keep);
  else await Promise.all(missing.map((s) => db.sets.where('[sessionId+order]').between([s.id, -Infinity], [s.id, Infinity]).each(keep)));
  const byOrder = (a: WorkoutSet, b: WorkoutSet) => a.order - b.order;
  summaryStats.fresh = missing.length;
  const fresh = new Map<string, Summary>();
  for (const s of missing) {
    const own = rows.get(s.id)!.sort(byOrder);
    fresh.set(s.id, { startedAt: s.startedAt, sets: own.filter(isWorkSet).length, logged: provingLog(s.startedAt, own), setIds: own.map((x) => x.id) });
  }
  // Kept only when no set changed while they were read.
  if (c.gen === gen) {
    for (const [id, summary] of fresh) {
      forget(c, id);
      c.bySession.set(id, summary);
      for (const setId of summary.setIds) c.owner.set(setId, id);
    }
  }
  return new Map(sessions.map((s) => [s.id, fresh.get(s.id) ?? kept.get(s.id)!]));
}
