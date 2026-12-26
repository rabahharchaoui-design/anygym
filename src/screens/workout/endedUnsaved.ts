// Sets checked here that a workout finished in another tab does not have. Finish there stops for every
// ✓ it can see; one that no store had taken yet (the phone refused it) ends up outside the workout. This
// tab leaves for Today then, and says so (useEndedWorkout). Read only: the values stay where they are (the
// journal, the drafts), and Undo of that Finish brings the row back.
import { db as defaultDb, type AnyGymDB } from '../../db/schema';
import { cancelledOf, committedOf, journalOf } from '../../db/rowReceipts';
import { sessionDrafts, type Draft } from '../../lib/drafts';
import { logQueue } from '../../lib/logQueue';
import { draftFp } from '../../lib/setTable';
import { entryFp } from './rowConflicts';
import { storageArg, type Deps } from './rowDeps';

/** Logs that failed because their workout had ended, by workout: set id -> fingerprint (clearing the drafts in the other tab can take their row away). */
const failedLate = new Map<string, Map<string, string>>();

/** Runs a Log's write and remembers it when it failed on an ended workout. Any other failure keeps its marked row, which counts by itself. */
export async function noteLate(sessionId: string, id: string, fp: string, db: AnyGymDB, write: () => Promise<boolean>): Promise<boolean> {
  try {
    const saved = await write();
    failedLate.get(sessionId)?.delete(id);
    return saved;
  } catch (err) {
    const s = await db.sessions.get(sessionId).catch(() => null);
    if (s === undefined || (s && s.endedAt !== undefined)) failedLate.set(sessionId, new Map(failedLate.get(sessionId)).set(id, fp));
    throw err;
  }
}

/** The ✓s of this tab, id -> fingerprint, by what its memory alone knows. */
function checkedHere(sessionId: string, deps: Deps): Map<string, string> {
  const out = new Map(failedLate.get(sessionId) ?? []);
  for (const d of sessionDrafts(sessionId, ...storageArg(deps)).values()) {
    const fp = d.submitted === undefined ? null : draftFp({ ...d, ...(d.sent as Partial<Draft> | undefined) });
    if (fp !== null) out.set(d.id, fp);
  }
  return out;
}

/** How many checked sets the ended workout does not hold: failed here, still marked in the drafts, or journaled after Finish. */
export async function unsavedAfterEnd(sessionId: string, deps: Deps = {}): Promise<number> {
  const db: AnyGymDB = deps.db ?? defaultDb;
  const checked = checkedHere(sessionId, deps);
  const [journal, committed, cancelled] = await Promise.all([journalOf(sessionId, db), committedOf(sessionId, db), cancelledOf(sessionId, db)]);
  for (const e of journal) checked.set(e.id, entryFp(e) ?? '');
  return [...checked].filter(([id, fp]) => !cancelled.has(id) && !(committed.has(id) && (committed.fps?.get(id) ?? fp) === fp)).length;
}

/** How long leaving waits for a Log still running: a write that hangs never keeps the lifter here. */
export const LEAVE_WAIT_MS = 3000;

/** And for the database to say what it holds. */
const READ_WAIT_MS = 1000;

/** `run`, or undefined when it fails or takes longer than `ms`. */
async function within<T>(run: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((resolve) => (timer = setTimeout(() => resolve(undefined), ms)));
  try {
    return await Promise.race([run, late]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Waits for the Logs still running (at most `ms`), then counts what the database does not hold. When it
 * cannot be read, only the Logs known to have failed on the ended workout count: never a number the app
 * is not sure of. Never rejects.
 */
export async function settleEnded(sessionId: string, deps: Deps = {}, ms = LEAVE_WAIT_MS, readMs = READ_WAIT_MS): Promise<number> {
  await within((deps.queue ?? logQueue).settle(sessionId), ms);
  return (await within(unsavedAfterEnd(sessionId, deps), readMs)) ?? failedLate.get(sessionId)?.size ?? 0;
}

/** What Today says; null when every checked set is in the workout. `gone`: the workout was discarded, not saved. */
export function endedText(count: number, gone: boolean): string | null {
  if (!count) return null;
  const sets = count === 1 ? '1 set did not save.' : `${count} sets did not save.`;
  if (gone) return `${sets} That workout was discarded.`;
  return `${sets} ${count === 1 ? 'It is' : 'They are'} not in this workout.`;
}
