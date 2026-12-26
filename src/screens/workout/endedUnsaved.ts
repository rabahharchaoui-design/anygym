// Sets checked here that a workout finished in another tab does not have. Finish there stops for every
// ✓ it can see; one that no store had taken yet (the phone refused it) ends up outside the workout. This
// tab leaves for Today then (useEndedWorkout), and Today says so (tellEnded). Read only: the values stay where they are (the
// journal, the drafts), and Undo of that Finish brings the row back.
import { db as defaultDb, type AnyGymDB } from '../../db/schema';
import { cancelledOf, committedOf, journalOf } from '../../db/rowReceipts';
import { sessionDrafts, type Draft } from '../../lib/drafts';
import { logQueue } from '../../lib/logQueue';
import { draftFp } from '../../lib/setTable';
import { handEnded } from '../today/endedHandover';
import { entryFp } from './rowConflicts';
import { storageArg, type Deps } from './rowDeps';

/** Logs that failed because their workout had ended, by workout: set id -> fingerprint (clearing the drafts in the other tab can take their row away). */
const failedLate = new Map<string, Map<string, string>>();

/** The sets already told about, by workout. */
const told = new Map<string, Set<string>>();

/** Runs a Log's write and remembers it when it failed on an ended workout. Any other failure keeps its marked row, which counts by itself. The workout's screen may be closed by now, so Today is told from here too. */
export async function noteLate(sessionId: string, id: string, fp: string, deps: Deps, write: () => Promise<boolean>): Promise<boolean> {
  try {
    const saved = await write();
    failedLate.get(sessionId)?.delete(id);
    return saved;
  } catch (err) {
    const s = await (deps.db ?? defaultDb).sessions.get(sessionId).catch(() => null);
    if (s === undefined || (s && s.endedAt !== undefined)) {
      failedLate.set(sessionId, new Map(failedLate.get(sessionId)).set(id, fp));
      void tellEnded(sessionId, deps); // not awaited: it waits for this very write to end
    }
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

/** The checked sets (their ids) the ended workout does not hold: failed here, still marked in the drafts, or journaled after Finish. */
export async function unsavedAfterEnd(sessionId: string, deps: Deps = {}): Promise<string[]> {
  const db: AnyGymDB = deps.db ?? defaultDb;
  const checked = checkedHere(sessionId, deps);
  const [journal, committed, cancelled] = await Promise.all([journalOf(sessionId, db), committedOf(sessionId, db), cancelledOf(sessionId, db)]);
  for (const e of journal) checked.set(e.id, entryFp(e) ?? '');
  return [...checked].filter(([id, fp]) => !cancelled.has(id) && !(committed.has(id) && (committed.fps?.get(id) ?? fp) === fp)).map(([id]) => id);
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
 * Waits for the Logs still running (at most `ms`), then lists what the database does not hold. When it
 * cannot be read, only the Logs known to have failed on the ended workout: never a number the app
 * is not sure of. Never rejects.
 */
export async function settleEnded(sessionId: string, deps: Deps = {}, ms = LEAVE_WAIT_MS, readMs = READ_WAIT_MS): Promise<string[]> {
  await within((deps.queue ?? logQueue).settle(sessionId), ms);
  return (await within(unsavedAfterEnd(sessionId, deps), readMs)) ?? [...(failedLate.get(sessionId)?.keys() ?? [])];
}

/** The workout is open again (Undo of that Finish): what was told is over, and a new failure is news. */
export function openedAgain(sessionId: string): void {
  for (const id of told.get(sessionId) ?? []) failedLate.get(sessionId)?.delete(id);
  told.delete(sessionId);
}

/**
 * The workout ended elsewhere: once this tab's Logs came to an end, hands Today the sentence for the sets
 * checked here that are not in it. Each set is told once, however often this is asked. Never rejects.
 */
export async function tellEnded(sessionId: string, deps: Deps = {}, ms = LEAVE_WAIT_MS, readMs = READ_WAIT_MS): Promise<void> {
  const ids = await settleEnded(sessionId, deps, ms, readMs);
  if (!ids.length) return;
  const now = await within((deps.db ?? defaultDb).sessions.get(sessionId).then((s) => (!s ? 'gone' : s.endedAt === undefined ? 'open' : 'ended')), readMs);
  const before = told.get(sessionId);
  if (now === 'open' || ids.every((id) => before?.has(id))) return; // opened again meanwhile, or no news
  told.set(sessionId, new Set([...(before ?? []), ...ids]));
  handEnded(endedText(ids.length, now === 'gone'));
}

/** What Today says. `gone`: the workout was discarded, not saved. */
export function endedText(count: number, gone: boolean): string {
  const sets = count === 1 ? '1 set did not save.' : `${count} sets did not save.`;
  if (gone) return `${sets} That workout was discarded.`;
  return `${sets} ${count === 1 ? 'It is' : 'They are'} not in this workout.`;
}
