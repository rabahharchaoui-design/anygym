// PLAN PERF1 (B): the last good result of a screen's live read, kept after the screen goes, so the
// screen drawn again (a tab tapped again, Back to a list) shows it in its first frame instead of a
// skeleton. Only reads that ask for it by name (useLive's `warm` option) are kept.
//
// Never stale after a write: each kept read keeps its Dexie live query open while its screen is
// gone. Dexie asks that query to run again only when a write touched what it read (Dexie's own
// table and key ranges); a kept read asked to run again while nobody shows it is dropped on the spot
// (nothing is read in the background), so the next visit reads afresh, as before. In the short
// moment between a write and Dexie's ask (a few task turns), nothing is served from here at all; a
// read Dexie is running again is not served until its new answer lands; a read from another day is
// never served (Today's words name days). A restore or an import drops everything.
// Memory: at most MAX_KEPT reads with no screen; the least recently shown goes first.
import Dexie, { liveQuery } from 'dexie';
import { readsFailing, type LiveState } from '../lib/liveState';
import { clearSpots } from '../lib/scrollMemory';

export type Warm = {
  /** One name per read and its inputs (`today.coach`, `history.list`); never shared by two different reads. */
  key: string;
  /** Shown again after this long, it is still drawn at once but read again quietly (time based words). */
  refreshAfterMs?: number;
  /** The reads failing test seam applies (as in every useLive read); false for a read that never had it. */
  failSeam?: boolean;
};

type Entry = {
  state: LiveState<unknown>;
  /** A first answer has landed (the Dexie query has run once). */
  hasValue: boolean;
  /** Dexie is running the read again after a write: its last answer may be old. */
  rerunning: boolean;
  readAt: number;
  refs: number;
  listeners: Set<(s: LiveState<unknown>) => void>;
  stop: (() => void) | null;
  query: () => Promise<unknown>;
  failSeam: boolean;
  lastUsed: number;
};

const MAX_KEPT = 40;
const entries = new Map<string, Entry>();

const dayOf = (t: number) => new Date(t).toDateString();

/** Writes whose Dexie follow up may not have run yet. 0: every kept read a write touched has been asked. */
let unsettled = 0;
/** Dexie asks the reads a write touched within two task turns (its lazy signal, then the query's own turn). */
const SETTLE_TURNS = 4;
function settleLater(turns: number) {
  setTimeout(() => (turns > 1 ? settleLater(turns - 1) : (unsettled = Math.max(0, unsettled - 1))), 0);
}
let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  // Fired in the write's own commit, before the code that awaited the write goes on.
  Dexie.on('storagemutated', () => {
    unsettled++;
    settleLater(SETTLE_TURNS);
  });
}

function stopEntry(e: Entry) {
  e.stop?.();
  e.stop = null;
}

function drop(key: string, e: Entry) {
  if (entries.get(key) === e) entries.delete(key);
  // A screen still showing it keeps its live query until it goes (release stops it then).
  if (e.refs === 0) stopEntry(e);
}

/** Drops every kept read (a restore, an import, a database replaced). */
export function dropWarmLive(): void {
  for (const [key, e] of [...entries]) drop(key, e);
  // PLAN POL1: nor shown where it was scrolled (the rows it was kept by may be other rows now).
  clearSpots();
}

/** Drops one kept read (Try again reads afresh). */
export function dropWarm(key: string): void {
  const e = entries.get(key);
  if (e) drop(key, e);
}

/** True when the kept read can be drawn as it is: answered, no error, nothing unsettled, read today. */
function servable(e: Entry, now: number): boolean {
  return e.hasValue && !e.rerunning && !e.state.error && unsettled === 0 && dayOf(e.readAt) === dayOf(now);
}

/** The kept state of `key` for a screen's first frame, or null (it then starts as loading, as before). */
export function warmStart<T>(key: string, now = Date.now()): LiveState<T> | null {
  const e = entries.get(key);
  return e && servable(e, now) ? (e.state as LiveState<T>) : null;
}

function start(key: string, e: Entry) {
  let live = true;
  const read = (): Promise<unknown> => {
    if (e.failSeam && readsFailing()) return Promise.reject(new Error('Reads failing (test seam)'));
    if (e.hasValue && e.refs === 0) {
      // Dexie asks again only after a write touched this read, and nobody shows it: never served
      // again, nothing read. Dropped before Dexie could hand this answer on.
      e.rerunning = true;
      queueMicrotask(() => (e.refs === 0 ? drop(key, e) : restart(key, e)));
      return Promise.resolve(e.state.data);
    }
    if (e.hasValue) e.rerunning = true;
    try {
      return e.query();
    } catch (error) {
      // A read that throws before it returns a promise (e.g. a missing table) is an error too.
      return Promise.reject(error);
    }
  };
  const sub = liveQuery(read).subscribe({
    next: (data) => {
      if (!live) return;
      e.hasValue = true;
      e.rerunning = false;
      e.readAt = Date.now();
      e.state = { data, ready: true, error: null };
      e.listeners.forEach((l) => l(e.state));
    },
    error: (error: unknown) => {
      if (!live) return;
      // The last good data is kept; a Dexie live query stops after an error, so this read is never
      // served again (Try again reads afresh).
      e.state = { data: e.state.data, ready: true, error: error ?? new Error('Read failed') };
      e.listeners.forEach((l) => l(e.state));
      drop(key, e);
    },
  });
  e.stop = () => {
    live = false;
    sub.unsubscribe();
  };
}

function restart(key: string, e: Entry) {
  stopEntry(e);
  e.rerunning = e.hasValue;
  start(key, e);
}

/**
 * The screen showing `warm.key` from now on: `onState` gets every new state. A kept read is reused
 * with no read at all; one that cannot be drawn as it is (a write unsettled, another day) is read
 * again. Returns the release.
 */
export function attachWarm<T>(warm: Warm, query: () => Promise<T>, onState: (s: LiveState<T>) => void, now = Date.now()): () => void {
  listen();
  const { key } = warm;
  let entry = entries.get(key);
  if (!entry) {
    entry = { state: { data: undefined, ready: false, error: null }, hasValue: false, rerunning: false, readAt: 0, refs: 0, listeners: new Set(), stop: null, query, failSeam: warm.failSeam !== false, lastUsed: now };
    entries.set(key, entry);
  }
  const e = entry;
  e.query = query;
  e.refs++;
  const listener = onState as (s: LiveState<unknown>) => void;
  e.listeners.add(listener);
  if (!e.stop) start(key, e);
  else if (!e.hasValue || e.rerunning) {
    // An answer is on its way (a first read, or a write the screen showing it saw): it comes here too.
  } else if (!servable(e, now)) {
    // A write not settled yet, or read on another day: read again, as a first visit would.
    restart(key, e);
  } else {
    listener(e.state);
    // Read long ago (words that depend on the time): drawn as it was, read again quietly.
    if (warm.refreshAfterMs !== undefined && now - e.readAt > warm.refreshAfterMs) restart(key, e);
  }
  return () => {
    e.listeners.delete(listener);
    e.refs = Math.max(0, e.refs - 1);
    e.lastUsed = Date.now();
    if (e.refs > 0) return;
    if (entries.get(key) !== e) stopEntry(e);
    else trim();
  };
}

/** At most MAX_KEPT reads without a screen; the least recently shown go first. */
function trim() {
  const idle = [...entries].filter(([, e]) => e.refs === 0).sort((a, b) => a[1].lastUsed - b[1].lastUsed);
  for (let i = 0; i < idle.length - MAX_KEPT; i++) drop(idle[i]![0], idle[i]![1]);
}

/** TEST ONLY: how many reads are kept. */
export const warmCount = (): number => entries.size;
