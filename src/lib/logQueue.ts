// Log set writes, owned outside the mounted set card (SPEC 13.3: switching cards mid write can
// never drop or duplicate a set). Per `${sessionId}:${exerciseId}` key (PLAN SV1):
// - one write runs at a time; submissions of DIFFERENT ids queue behind it in tap order, each with
//   its own write and its own result (a row is acknowledged only after its own set committed);
// - only the SAME id is deduplicated: a second submit of an id queued or running gets its promise;
// - the id a set is logged with belongs to its pending row (its draft, PLAN 1.7h), so a card that
//   unmounts and remounts during a write, or an app restart, logs the same row with the same id;
// - after a write lands, `landed` runs once (mounted or not), then every mounted consumer hears it.
// Finish closes the workout's queue synchronously (PLAN 1.7h): from that moment no new submission
// is accepted, so nothing can land after Finish counted the sets. A check accepted before (its row
// claimed) still writes, and `settle` waits for it. A failed Finish reopens the queue.
// Row claims (PLAN 1.12, 1.7j): a ✓ claims its row's stable identity (the id its pending row is
// logged with, never its displayed position) with one submission, synchronously (PLAN SV1: the
// exercise counts as pending, and Finish waits, from the tap on, even before the write starts).
// While the claim runs, every further ✓ on that row resolves to the same submission. After it landed and until the view shows
// that id among its committed sets, the view is a stale render (the write landed and the drafts
// moved up, but the live query has not delivered the new set yet): every ✓ of that exercise is
// ignored, because a stale row could be the one just logged. Once the view's committed sets hold
// the id, the claim is released, whatever row positions moved meanwhile (checking a later row
// first never leaves another enabled ✓ dead). Never time based. A failed claim is dropped, so ✓
// again or Try again can log the row (with the same id, rowLog.ts).
// Failed writes are not tracked here: the row's draft keeps its `submitted` mark until a retry
// lands or the user discards it (screens/workout/rowLog.ts), which survives a reload.

export type Landed = (loggedId: string) => void;

export type LogQueue = {
  /**
   * Runs `write` once every earlier submission of this key has settled; a submission of the same
   * id still queued or running is returned instead (one write per id). When it lands (true),
   * `landed` runs once before the subscribers hear about it. Resolves false when the write failed
   * or threw, or without writing when the workout's queue is closed and the id was not claimed
   * before that.
   */
  submit: (key: string, id: string, write: (id: string) => Promise<boolean>, landed?: Landed) => Promise<boolean>;
  /** True while a submission of this key is claimed, queued or running. */
  pending: (key: string) => boolean;
  /** Called with the logged id after each landed write of this key. Returns the unsubscribe. */
  subscribe: (key: string, fn: Landed) => () => void;
  /**
   * Another write of this workout that Finish must count after (a logged set's type, PLAN 1.7j):
   * refused (null, `write` never runs) once Finish closed the workout; while it runs, `settle`
   * waits for it.
   */
  mutate: <T>(sessionId: string, write: () => Promise<T>) => Promise<T> | null;
  /** True while any write of this workout is claimed, queued or running (Finish says it waits). */
  busy: (sessionId: string) => boolean;
  /** Waits until no write of this workout is running (Finish). Never rejects. */
  settle: (sessionId: string) => Promise<void>;
  /**
   * TF1 (a reload into a new version): waits until no write of any workout is claimed, queued or
   * running. True when every one waited for landed; false when one failed, or after `ms` with
   * one still running (then nothing may be thrown away). Never rejects.
   */
  allLanded: (ms: number) => Promise<boolean>;
  /** Finish started: no new write of this workout starts (synchronous). */
  close: (sessionId: string) => void;
  /** Finish failed or was refused: writes work again. */
  reopen: (sessionId: string) => void;
  closed: (sessionId: string) => boolean;
  /**
   * Claims the row with stable identity `id` (its draft id) of this key with the submission `start`
   * makes, unless that id is claimed already: then that claim's promise is returned and `start`
   * never runs.
   */
  claim: (key: string, id: string, start: () => Promise<boolean>) => Promise<boolean>;
  /** True while the id's claim runs, or landed and is not released yet. */
  claimed: (key: string, id: string) => boolean;
  /** True while a claim of this key landed and the view has not shown its set yet (a stale render). */
  stale: (key: string) => boolean;
  /**
   * The view's committed sets of this key: claims of ids among them are done. A claim still running
   * is kept, and released the moment it lands.
   */
  release: (key: string, committed: (id: string) => boolean) => void;
};

/** What Replace and Remove say while a set of that exercise is still saving (PLAN SV1). */
export const STILL_SAVING = 'Still saving a set. Try again in a moment.';

export const logKey = (sessionId: string, exerciseId: string) => `${sessionId}:${exerciseId}`;

const sessionOf = (key: string) => key.slice(0, key.indexOf(':'));

export function createLogQueue(): LogQueue {
  /** Submissions queued or running, by key then id. */
  const inflight = new Map<string, Map<string, Promise<boolean>>>();
  /** The last submission of each key: the next one starts after it settled. */
  const tails = new Map<string, Promise<unknown>>();
  const listeners = new Map<string, Set<Landed>>();
  const shut = new Set<string>();
  /** Other writes (mutate) still running, by workout: each resolves true when it landed. */
  const others = new Map<string, Set<Promise<boolean>>>();
  type Claim = { landed: boolean; seen: boolean; running: boolean; promise: Promise<boolean> };
  const claims = new Map<string, Map<string, Claim>>();
  const claimRunning = (key: string, id: string) => claims.get(key)?.get(id)?.running ?? false;
  /** Every write of a workout (or of every workout) still claimed, queued or running; each resolves true when it landed. */
  const runningOf = (sessionId?: string): Array<Promise<boolean>> => {
    const mine = (s: string) => sessionId === undefined || s === sessionId;
    const out: Array<Promise<boolean>> = [];
    for (const [k, ids] of inflight) if (mine(sessionOf(k))) out.push(...ids.values());
    for (const [k, rows] of claims) if (mine(sessionOf(k))) for (const c of rows.values()) if (c.running) out.push(c.promise);
    for (const [s, set] of others) if (mine(s)) out.push(...set);
    return out;
  };

  return {
    submit(key, id, write, landed) {
      const ids = inflight.get(key) ?? new Map<string, Promise<boolean>>();
      const same = ids.get(id);
      if (same) return same;
      if (shut.has(sessionOf(key)) && !claimRunning(key, id)) return Promise.resolve(false);
      const before = tails.get(key) ?? Promise.resolve();
      let run: Promise<boolean> | null = null;
      run = (async () => {
        try {
          await before; // the write starts after `run` is stored, and after the earlier ones settled
          const ok = await write(id);
          if (ok) {
            landed?.(id);
            for (const fn of [...(listeners.get(key) ?? [])]) fn(id);
          }
          return ok;
        } catch {
          return false;
        } finally {
          if (ids.get(id) === run) ids.delete(id);
          if (!ids.size && inflight.get(key) === ids) inflight.delete(key);
          if (tails.get(key) === run) tails.delete(key);
        }
      })();
      ids.set(id, run);
      inflight.set(key, ids);
      tails.set(key, run);
      return run;
    },
    pending: (key) => (inflight.get(key)?.size ?? 0) > 0 || [...(claims.get(key)?.values() ?? [])].some((c) => c.running),
    subscribe(key, fn) {
      const set = listeners.get(key) ?? new Set<Landed>();
      set.add(fn);
      listeners.set(key, set);
      return () => {
        set.delete(fn);
        if (!set.size) listeners.delete(key);
      };
    },
    mutate(sessionId, write) {
      if (shut.has(sessionId)) return null;
      const set = others.get(sessionId) ?? new Set<Promise<boolean>>();
      others.set(sessionId, set);
      const p = write();
      const done = p.then(
        () => true,
        () => false,
      );
      set.add(done);
      void done.then(() => {
        set.delete(done);
        if (!set.size && others.get(sessionId) === set) others.delete(sessionId);
      });
      return p;
    },
    busy: (sessionId) => runningOf(sessionId).length > 0,
    async settle(sessionId) {
      for (;;) {
        const running = runningOf(sessionId);
        if (!running.length) return;
        await Promise.all(running);
      }
    },
    async allLanded(ms) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<false>((resolve) => (timer = setTimeout(() => resolve(false), ms)));
      try {
        for (;;) {
          const running = runningOf();
          if (!running.length) return true;
          const all = Promise.all(running).then((oks) => oks.every(Boolean));
          if (!(await Promise.race([all, late]))) return false;
        }
      } finally {
        clearTimeout(timer);
      }
    },
    close: (sessionId) => void shut.add(sessionId),
    reopen: (sessionId) => void shut.delete(sessionId),
    closed: (sessionId) => shut.has(sessionId),
    claim(key, id, start) {
      const rows = claims.get(key) ?? new Map<string, Claim>();
      claims.set(key, rows);
      const held = rows.get(id);
      if (held) return held.promise;
      const entry: Claim = { landed: false, seen: false, running: true, promise: Promise.resolve(false) };
      rows.set(id, entry);
      const drop = () => {
        if (rows.get(id) === entry) rows.delete(id);
        if (!rows.size && claims.get(key) === rows) claims.delete(key);
      };
      entry.promise = (async () => {
        try {
          const ok = await start();
          entry.running = false;
          // Already shown as committed while it ran: done at once.
          if (ok && !entry.seen) entry.landed = true;
          else drop();
          return ok;
        } catch {
          entry.running = false;
          drop();
          return false;
        }
      })();
      return entry.promise;
    },
    claimed: (key, id) => claims.get(key)?.has(id) ?? false,
    stale: (key) => [...(claims.get(key)?.values() ?? [])].some((c) => c.landed),
    release(key, committed) {
      const rows = claims.get(key);
      if (!rows) return;
      for (const [id, c] of rows) {
        if (!committed(id)) continue;
        if (c.landed) rows.delete(id);
        else c.seen = true;
      }
      if (!rows.size) claims.delete(key);
    },
  };
}

/** The app's one queue: every mounted card of a workout shares it. */
export const logQueue = createLogQueue();
