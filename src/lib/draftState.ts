// The drafts' memory copy per storage (split from drafts.ts, PLAN SV2, without behavior change): the
// workout's drafts this tab holds, which rows it changed since its last write (dirty), and the
// IndexedDB snapshot that is the authority while localStorage refuses writes (hydrated).
import type { Draft } from './draftTypes';
import { DRAFTS_KEY, storage, validDraft, type StorageLike, type Store } from './draftStore';

/**
 * Drafts taken straight from their IndexedDB mirror at startup because localStorage refused them
 * (PLAN 1.7i, hydrateDrafts): authoritative over what localStorage holds until a write to it works.
 */
export const hydrated = new WeakMap<object, Store>();

export function read(s: StorageLike): Store {
  const h = hydrated.get(s);
  if (h) return h;
  try {
    const v = JSON.parse(s.getItem(DRAFTS_KEY) ?? '{}') as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Store) : {};
  } catch {
    return {};
  }
}

/**
 * The session level memory copy, one per storage (the phone's localStorage, or none): the source
 * of truth while the app is open, so a storage write that fails (full or blocked) never loses a
 * pending weight, reps or running hold when switching cards. Once a workout has a copy it is
 * complete (filled from storage first), and every storage write is that whole copy, never a merge
 * into what storage held: a draft only memory kept comes back after a reload once storage works
 * again, and a cleared draft stays cleared.
 */
export type Memory = { session: string | null; drafts: Map<string, Draft>; /** Something typed is known to be in no store (draftUnsaved.ts). */ unsaved: boolean; dirty: Set<string>; /** The latest persistRows run: only it publishes to localStorage. */ persist?: number; /** localStorage took the latest whole copy (TF1: then nothing is only in memory). */ local?: boolean };
const memories = new WeakMap<object, Memory>();
export const NO_STORAGE = {};

export function memoryOf(s: StorageLike | null): Memory {
  const k = s ?? NO_STORAGE;
  let m = memories.get(k);
  if (!m) {
    m = { session: null, drafts: new Map(), unsaved: false, dirty: new Set() };
    memories.set(k, m);
  }
  return m;
}

/** The complete copy of this workout's drafts; other workouts are dropped (only one is in progress). */
export function sessionCopy(m: Memory, sessionId: string, s: StorageLike | null): Map<string, Draft> {
  if (m.session !== sessionId) {
    m.session = sessionId;
    m.drafts = new Map();
    m.dirty = new Set();
    const stored = s ? (read(s)[sessionId] ?? {}) : (hydrated.get(NO_STORAGE)?.[sessionId] ?? {});
    for (const [ex, d] of Object.entries(stored)) if (validDraft(d)) m.drafts.set(ex, d);
  }
  return m.drafts;
}

/** The anygym-drafts value the memory copy stands for (null: no drafts). */
export function memoryValue(m: Memory): string | null {
  return m.session && m.drafts.size ? JSON.stringify({ [m.session]: Object.fromEntries(m.drafts) }) : null;
}

/** True when `s` is the phone's own storage (or none when the phone has none): the one IndexedDB mirrors, like durable.ts. */
export function isPhone(s: StorageLike | null): boolean {
  const phoneStorage = storage();
  return s === null ? phoneStorage === null : s === phoneStorage;
}
