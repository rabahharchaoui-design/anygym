// THE GATE (PLAN 3.5e): the one place a candidate move can become part of the app. Candidates
// (data/catalog-candidates.json) are never used in any suggestion, plan, swap, quick card, Up next
// or picker result until G approves them on this phone's Review screen. Every lookup the app makes
// (photos, muscles, names, the swap ladders, ordering profiles) asks `approvedCandidate` or
// `approvedLadder`, which know only the ids set here; with none approved they return nothing, so
// every suggestion path returns exactly what it did before candidates existed. Rejected and Fix
// candidates are simply never approved. Only the owner Review screen reads `ownerCandidates`.
// The file itself is its own chunk, loaded only when this phone has approvals or opens the review
// (loadCandidateFile), so everyone else never downloads it.
import type { CandidateFile, CandidateRecord } from '../lib/candidates/types';
import type { Candidate, Pattern } from '../lib/swap';
import { rankCardio, type CardioMove } from '../lib/cardio';

let FILE: CandidateFile | null = null;
let ALL = new Map<string, CandidateRecord>();
let loading: Promise<CandidateFile> | null = null;

/** Loads the candidate file once (a failed load is tried again next time). */
export function loadCandidateFile(): Promise<CandidateFile> {
  if (FILE) return Promise.resolve(FILE);
  loading ??= import('../../data/catalog-candidates.json').then(
    (m) => {
      FILE = m.default as unknown as CandidateFile;
      ALL = new Map(FILE.candidates.map((c) => [c.id, c]));
      return FILE;
    },
    (e: unknown) => {
      loading = null;
      throw e;
    },
  );
  return loading;
}

let approved: ReadonlySet<string> = new Set();
let version = 0;
const listeners = new Set<() => void>();

/** Sets the approved ids (from this phone's review rows). Ids that are not candidates (or before the file loaded) are ignored. */
export function setApproved(ids: Iterable<string>): void {
  const next = new Set([...ids].filter((id) => ALL.has(id)));
  if (next.size === approved.size && [...next].every((id) => approved.has(id))) return;
  approved = next;
  version += 1;
  for (const fn of listeners) fn();
}

/** Bumped whenever the approved set changes: caches keyed on catalog data drop their entries. */
export const approvedVersion = (): number => version;

/** Called after every change of the approved set (the data modules clear their caches). */
export function onApprovedChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** An approved candidate's record; undefined for any id G has not approved on this phone. */
export function approvedCandidate(id: string): CandidateRecord | undefined {
  return approved.has(id) ? ALL.get(id) : undefined;
}

export const isApprovedCandidate = (id: string): boolean => approved.has(id);

// PLAN DECK1 (A): the candidates the swap and curate decks offer without an approval on this phone
// (lib/candidates/usable.ts: every automatic check agrees, and not marked Wrong or Fix here). They
// join the decks' pool only (deckLadder, data/patterns.ts DECK_SWAP_DATA): never a generated plan,
// a quick build, Up next or a focus pick, which keep asking approvedLadder. Set by db/deckCandidates.ts
// when a deck opens; empty until then.
let deckOnly: ReadonlySet<string> = new Set();
let deckVersion = 0;
let deckSet = false;

/** Sets the deck's candidate ids (ids that are not candidates, or before the file loaded, are ignored). */
export function setDeckCandidates(ids: Iterable<string>): void {
  const next = new Set([...ids].filter((id) => ALL.has(id)));
  deckSet = true;
  if (next.size === deckOnly.size && [...next].every((id) => deckOnly.has(id))) return;
  deckOnly = next;
  deckVersion += 1;
  for (const fn of listeners) fn();
}

/** Bumped whenever the deck's candidates change. */
export const deckCandidatesVersion = (): number => deckVersion;
/** A deck has set its candidates on this phone (since the app started). */
export const deckCandidatesSet = (): boolean => deckSet;

/** A candidate the app may show as itself (its own photos, muscles and name): approved here, or offered by the decks. */
export function knownCandidate(id: string): CandidateRecord | undefined {
  return approved.has(id) || deckOnly.has(id) ? ALL.get(id) : undefined;
}

export const isKnownCandidate = (id: string): boolean => approved.has(id) || deckOnly.has(id);

/** The deck only candidates of one swap ladder, in id order (approved ones are in the ladders already). */
export function deckLadder(pattern: Pattern): Candidate[] {
  return ladderOf([...deckOnly].filter((id) => !approved.has(id)).sort(), pattern);
}

/** The approved candidates of one swap ladder, as ladder candidates, in id order (they join the ladder last). */
export function approvedLadder(pattern: Pattern): Candidate[] {
  return ladderOf([...approved].sort(), pattern);
}

function ladderOf(ids: readonly string[], pattern: Pattern): Candidate[] {
  const out: Candidate[] = [];
  for (const id of ids) {
    const c = ALL.get(id)!;
    if (!c.ladder || c.pattern !== pattern) continue;
    out.push({ id: c.id, requires: c.requires.map((g) => [...g]), load: c.load, ...(c.bar ? { bar: c.bar } : {}), ...(c.eachSide ? { eachSide: true } : {}), ...(c.timed ? { timed: true } : {}) });
  }
  return out;
}

/**
 * PLAN 3.5j: the cardio moves G approved on this phone that are done on a machine (treadmill,
 * elliptical, stairs, bike, rower), best first. None approved: none (a warm up or finisher slot stays empty).
 */
export function approvedCardio(): CardioMove[] {
  const out: CardioMove[] = [];
  for (const id of approved) {
    const c = ALL.get(id)!;
    if (c.pattern === 'cardio' && c.requires.length) out.push({ id: c.id, requires: c.requires.map((g) => [...g]) });
  }
  return rankCardio(out);
}

/**
 * PLAN 3.6g: the lifts G approved on this phone that sit in no swap ladder and whose primary muscle
 * is the forearms (wrist curls): the sure moves the Grip and Forearms focus picks are served with,
 * in id order. None approved: none, and those picks keep saying "no exercises yet".
 */
export function approvedFocusLifts(): Candidate[] {
  const out: Candidate[] = [];
  for (const id of [...approved].sort()) {
    const c = ALL.get(id)!;
    if (c.ladder || c.pattern !== 'accessory' || c.timed || !c.primaryMuscles.includes('forearms')) continue;
    out.push({ id: c.id, requires: c.requires.map((g) => [...g]), load: c.load, ...(c.bar ? { bar: c.bar } : {}), ...(c.eachSide ? { eachSide: true } : {}) });
  }
  return out;
}

/** Owner Review screen only (SPEC 9.4): every candidate, approved or not, to decide on (after loadCandidateFile). */
export const ownerCandidates = (): readonly CandidateRecord[] => FILE?.candidates ?? [];

/** The source commit the candidate ids belong to (after loadCandidateFile). */
export const candidateSourceSha = (): string => FILE?.source.sha ?? '';
