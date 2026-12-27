// Which sessions of a history file were imported before (SPEC 9.3: the same workout is never written
// twice; saved data is sacred: no stored row is read as anything but what it is, none is changed).
// Pure. Open bugs Dec 14 and Dec 15: recognising an imported workout must not depend on which of the
// hash formats its stored row carries. Every historical hash of a file session is computed
// (anygymImportV1.ts: hash, priorHash, intermediateHash, legacyHash) and any may match; where the stored
// hash cannot tell (it counted notes that were edited since, or a legacy hash shared by several
// entries), the stored row's own exercise and sets decide. Decisions (G): an edited note, a session's
// or a set's, is the same workout; sessions that might be one stored row but differ are held, never guessed.
// Dec 27: a stored row knows the name its entry had in its file (importMap). An entry written as the same
// exercise with the same sets under another name may be another workout (or the entry, renamed): it is held,
// said on the review screen, and imported when the person says so; never called imported on that match.
import type { Load, SetKind } from '../../db/types';
import { contentHash, normalizeName, type ImportedSession } from './anygymImportV1';

/** A stored imported set, as a duplicate check reads it (never its note). */
export type KnownSet = { kind: SetKind; reps?: number; load?: Load };
/**
 * One imported session already on the phone: its hash, the exercise it was written as, its sets, and the
 * entry's name in the file it came from (absent on imports from before PLAN 3.2).
 */
export type StoredImport = { hash: string; exerciseId: string; sets: KnownSet[]; fileName?: string };
/** The hashes of every imported session on the phone, with the stored rows when they were read. */
export type KnownImports = ReadonlySet<string> & { stored?: readonly StoredImport[] };

export type KnownLookup = {
  /** The file entry is skipped on the review screen: it never takes an old match, it is never written. */
  skipped: (s: ImportedSession) => boolean;
  /** The exercise the session is (or, skipped, would be) written as; undefined until one is known. */
  targetId: (s: ImportedSession) => string | undefined;
  /** The sets it would write, from the file's own numbers (no review edits); null when not built yet. */
  setsOf: (s: ImportedSession) => KnownSet[] | null;
  /** A held session the person chose to import anyway: it is written like any new one. */
  anyway?: (s: ImportedSession) => boolean;
};

export type Known = { already: Set<ImportedSession>; held: Set<ImportedSession> };

const setKey = (sets: readonly KnownSet[]): string => contentHash(sets.map((x) => ({ k: x.kind, r: x.reps ?? null, l: x.load ?? null })));

/** The same workout as a stored row: the same exercise, and the same sets (kind, reps, load) in order. */
function isStored(s: ImportedSession, row: StoredImport, look: KnownLookup): boolean {
  const sets = look.setsOf(s);
  return !!sets && look.targetId(s) === row.exerciseId && setKey(sets) === setKey(row.sets);
}

/** The stored row came from an entry of this name; case and punctuation aside, like every name match. */
function sameName(s: ImportedSession, fileName: string): boolean {
  return s.name === fileName || (normalizeName(fileName) !== '' && normalizeName(s.name) === normalizeName(fileName));
}

export function knownSessions(sessions: readonly ImportedSession[], existing: KnownImports, look: KnownLookup): Known {
  const already = new Set<ImportedSession>();
  const held = new Set<ImportedSession>();
  const claimed = new Set<string>();
  const stored = new Map((existing.stored ?? []).map((r) => [r.hash, r]));
  const open = (s: ImportedSession) => !already.has(s) && !held.has(s);
  // Imported before only under the row's own name (these matches do not count the name themselves).
  const settle = (s: ImportedSession, fileName: string | undefined) => (fileName !== undefined && sameName(s, fileName) ? already : held).add(s);

  // 1. Hashes that name one session (its content and its count among equal ones, or its place in the file).
  for (const s of sessions) {
    const h = [s.hash, s.priorHash, s.intermediateHash].find((x) => !!x && existing.has(x) && !claimed.has(x));
    if (h) {
      already.add(s);
      claimed.add(h);
    }
  }

  // 2. The pre Dec 11 hash: entries sharing a plan exercise and sets share it, and that import saved one of them.
  const groups = new Map<string, ImportedSession[]>();
  for (const s of sessions) if (open(s) && existing.has(s.legacyHash) && !claimed.has(s.legacyHash)) groups.set(s.legacyHash, [...(groups.get(s.legacyHash) ?? []), s]);
  for (const [hash, group] of groups) {
    claimed.add(hash);
    const live = group.filter((s) => !look.skipped(s));
    // All equal (one name): whichever was saved is this session; a skipped entry never takes it.
    if (group.every((s) => s.name === group[0]!.name)) {
      if (live[0]) settle(live[0], stored.get(hash)?.fileName ?? live[0].name);
      continue;
    }
    // They differ: the stored row tells which one it is, when exactly one could be it.
    const row = stored.get(hash);
    const could = row ? group.filter((s) => isStored(s, row, look)) : [];
    if (could.length === 1) {
      if (!look.skipped(could[0]!)) settle(could[0]!, row!.fileName ?? could[0]!.name);
    } else for (const s of live) held.add(s);
  }

  // 3. A stored row no hash of this file names (its old hash counted a note edited since, or the file's
  // entries moved): the same exercise with the same sets under the same name is that workout. Under another
  // name, or when the row does not know its name, it only might be: held.
  for (const row of existing.stored ?? []) {
    if (claimed.has(row.hash)) continue;
    const could = sessions.filter((s) => open(s) && !look.skipped(s) && isStored(s, row, look));
    if (could.length === 0) continue;
    claimed.add(row.hash);
    if (could.some((s) => s.name !== could[0]!.name)) for (const s of could) held.add(s);
    else settle(could[0]!, row.fileName);
  }
  for (const s of [...held]) if (look.anyway?.(s)) held.delete(s);
  return { already, held };
}
