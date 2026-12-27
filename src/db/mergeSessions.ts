// Which of a backup's workouts Merge adds (SPEC 9.2). Read inside the merge's own transaction.
import { CATALOG_NAMES, exerciseNameOf } from '../data/importMatch';
import type { Backup } from '../lib/backup';
import { olderHashes, type StoredWorkout } from '../lib/import/importPair';
import type { AnyGymDB } from './schema';
import type { Session, WorkoutSet } from './types';

const catalogName = (id: string | null | undefined): string | undefined => CATALOG_NAMES.find((c) => c.id === id)?.name;

/** The imported workouts among these, as the check of both hash formats reads them. */
function importedWorkouts(sessions: readonly Session[], sets: readonly WorkoutSet[]): StoredWorkout[] {
  const bySession = new Map<string, WorkoutSet[]>();
  for (const x of sets) bySession.set(x.sessionId, [...(bySession.get(x.sessionId) ?? []), x]);
  return sessions.flatMap((s): StoredWorkout[] => {
    const own = (bySession.get(s.id) ?? []).sort((a, b) => a.order - b.order);
    if (!s.imported || !s.importHash || !own.length) return [];
    const { exerciseId, importMap: map } = own[0]!;
    const name = exerciseNameOf(exerciseId);
    const names = [name, catalogName(map?.catalogId)].filter((n) => n !== undefined);
    return [{ hash: s.importHash, fileName: map?.fileName ?? name ?? '', names, sets: own }];
  });
}

/**
 * The workouts not on the phone by id, and (PLAN 3.6d, audit A8) for an imported one, not by its content
 * either: an import gives each workout a new id, so the same history imported on both phones would come
 * in twice. Its import hash is what Import itself checks; issue #29: under either format, when one phone
 * imported the file before Dec 13 (lib/import/importPair.ts). The phone's copy is the one kept.
 */
export async function sessionsToAdd({ tables }: Backup, db: AnyGymDB): Promise<Set<string>> {
  const here = await db.sessions.filter((s) => s.imported && !!s.importHash).toArray();
  const hashes = new Set(here.map((s) => s.importHash!));
  const added = new Set<string>();
  const imported: Session[] = [];
  for (const s of tables.sessions) {
    if (await db.sessions.get(s.id)) continue;
    if (s.imported && s.importHash) {
      if (hashes.has(s.importHash)) continue;
      hashes.add(s.importHash);
      imported.push(s);
    }
    added.add(s.id);
  }
  if (!imported.length || !here.length) return added;
  const own = new Set(here.map((s) => s.importHash!));
  const phone = importedWorkouts(here, await db.sets.where('sessionId').anyOf(here.map((s) => s.id)).toArray());
  const file = importedWorkouts(tables.sessions, tables.sets);
  const theirs = olderHashes(file, phone);
  const ours = new Set(olderHashes(phone, file).values());
  for (const s of imported) {
    const older = theirs.get(s.importHash!);
    if (ours.has(s.importHash!) || (older !== undefined && own.has(older))) added.delete(s.id);
  }
  return added;
}
