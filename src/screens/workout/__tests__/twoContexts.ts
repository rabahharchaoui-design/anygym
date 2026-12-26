// Two app contexts (tabs) for the saving tests: each is a fresh set of modules (own drafts memory, own
// log queue, own Dexie connection) over one IndexedDB and one phone localStorage. Extracted from
// tf1-save-crossctx.test.ts. No seam in the app: a step is paused by wrapping `transaction` on that
// context's own Dexie instance, so a transaction is only held BEFORE it is created, never inside.
import 'fake-indexeddb/auto';
import { vi } from 'vitest';
import type { Load } from '../../../db/types';

export const lb = (total: number): Load => ({ kind: 'single', unit: 'lb', total });
export const DRAFTS = 'anygym-drafts';

export type Phone = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { refuse: boolean };

/** The phone's one localStorage. `refuse`: a write of the drafts throws (full). */
export function phoneStorage(onDrafts: () => void = () => undefined): Phone {
  const disk = new Map<string, string>();
  const guard = (k: string) => {
    if (k !== DRAFTS) return;
    if (phone.refuse) throw new DOMException('full', 'QuotaExceededError');
    onDrafts();
  };
  const phone: Phone = {
    refuse: false,
    getItem: (k) => disk.get(k) ?? null,
    setItem: (k, v) => (guard(k), void disk.set(k, v)),
    removeItem: (k) => (guard(k), void disk.delete(k)),
  };
  return phone;
}

/** One app context: fresh modules, so its own drafts memory, log queue and database connection. */
export async function tab() {
  vi.resetModules();
  const heard: Array<(e: { key: string }) => void> = [];
  vi.stubGlobal('addEventListener', (type: string, fn: (e: { key: string }) => void) => void (type === 'storage' && heard.push(fn)));
  const [workouts, rowLog, setTable, drafts, ids, schema, pending] = await Promise.all([
    import('../../../db/workouts'),
    import('../rowLog'),
    import('../../../lib/setTable'),
    import('../../../lib/drafts'),
    import('../../../db/ids'),
    import('../../../db/schema'),
    import('../../../lib/finishPending'),
  ]);
  return { workouts, rowLog, setTable, drafts, ids, db: schema.db, pending, /** The browser's `storage` event, delivered now. */ storageEvent: () => heard.forEach((fn) => fn({ key: DRAFTS })) };
}
export type Tab = Awaited<ReturnType<typeof tab>>;

/** useLogRow.log, synchronous: the row is marked submitted and stored; no write yet. */
export function tapLog(t: Tab, sessionId: string, exerciseId: string, reps: number) {
  const before = t.rowLog.rowsOf(sessionId, exerciseId);
  const marked = t.setTable.markSubmitted(before, [], 0, { load: lb(100), type: 'normal', gymId: 'g', reps }, t.ids.newId);
  t.drafts.writeDrafts(sessionId, t.setTable.slotChanges(exerciseId, before, marked.slots));
  return marked.draft;
}

/** Lets every transaction already created, and what runs after its commit, finish. */
export async function drain(...tabs: Tab[]) {
  for (let i = 0; i < 2; i++) {
    for (const t of tabs) await t.db.transaction('rw', t.db.kv, () => t.db.kv.count());
    await new Promise((r) => setTimeout(r, 0));
  }
}

/** Holds this context's next transaction over exactly `tables` before it is created. */
export function holdTransaction(t: Tab, tables: readonly string[]) {
  const real = t.db.transaction;
  const want = [...tables].sort().join();
  let open = () => {};
  let arrive = () => {};
  const opened = new Promise<void>((r) => (open = r));
  const arrived = new Promise<void>((r) => (arrive = r));
  const names = (args: unknown[]) => args.flat().filter((x): x is { name: string } => !!x && typeof x === 'object' && 'name' in x).map((x) => x.name).sort().join();
  t.db.transaction = function (this: unknown, ...args: unknown[]) {
    if (names(args.slice(1)) !== want) return (real as (...a: unknown[]) => unknown).apply(t.db, args);
    t.db.transaction = real;
    arrive();
    return opened.then(() => (real as (...a: unknown[]) => unknown).apply(t.db, args));
  } as typeof real;
  return { arrived, open: () => (open(), void (t.db.transaction = real)) };
}

/** The tables of the transactions the steps are held at (a change of either makes a hold never arrive, and its test fail). */
export const SET_WRITE = ['sessions', 'sets', 'orderCounters', 'submissions', 'journal', 'tombstones']; // db/workoutSets.ts logSet
export const RECONCILE = ['sets', 'submissions', 'journal', 'tombstones']; // rowLog.ts reconcileSession

/** Every order of two sequences that keeps each one's own order. */
export function interleavings<T>(a: readonly T[], b: readonly T[]): T[][] {
  if (!a.length || !b.length) return [[...a, ...b]];
  return [...interleavings(a.slice(1), b).map((r) => [a[0]!, ...r]), ...interleavings(a, b.slice(1)).map((r) => [b[0]!, ...r])];
}

/** While `on`, a put of the drafts' IndexedDB copy (db.kv anygym-drafts) is refused; `journal`: a journal put too. */
export function refusePuts() {
  const put = IDBObjectStore.prototype.put;
  const state = { mirror: false, journal: false, restore: () => void (IDBObjectStore.prototype.put = put) };
  IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...a: [unknown, IDBValidKey?]) {
    const mirrorRow = this.name === 'kv' && (a[0] as { key?: string }).key === DRAFTS;
    if ((mirrorRow && state.mirror) || (this.name === 'journal' && state.journal)) throw new DOMException('injected write failure', 'UnknownError');
    return put.apply(this, a);
  } as typeof put;
  return state;
}

/** An empty phone for the next run of the same two contexts: no rows in any table, a new localStorage. */
export async function freshPhone(...tabs: Tab[]): Promise<Phone> {
  const phone = phoneStorage();
  vi.stubGlobal('localStorage', phone);
  await Promise.all(tabs[0]!.db.tables.map((t) => t.clear()));
  await drain(...tabs);
  return phone;
}

/** One Log of a context, in the three steps the app takes (each is one task or one transaction). */
export function logSteps(t: Tab, sessionId: string, reps: number) {
  let draft: ReturnType<typeof tapLog> | undefined;
  let write: Promise<boolean> | undefined;
  let hold: ReturnType<typeof holdTransaction> | undefined;
  return {
    /** The ✓: localStorage and, behind it, the drafts' IndexedDB copy (persistRows). */
    tap: () => void (draft = tapLog(t, sessionId, 'ex', reps)),
    /** After paint: the journal transaction, up to the set's own transaction. */
    journal: async () => {
      hold = holdTransaction(t, SET_WRITE);
      write = t.rowLog.submitRow(sessionId, 'ex', draft!);
      await Promise.race([hold.arrived, write]);
    },
    /** The set's transaction (logSet) and the reconcile after it. */
    set: async () => {
      hold!.open();
      await write;
    },
    draft: () => draft!,
    /** What useLogRow hears: false is "Could not save that set". */
    ok: () => write!,
  };
}
