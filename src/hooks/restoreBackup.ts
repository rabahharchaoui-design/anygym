// What a restore asks of the database around the restore itself (SPEC 9.2): whether it has to wait,
// whether this phone is still new, and (issue 21) what is left to do after one from the welcome screen.
import { startDb } from '../db/bootstrap';
import { clearIntakeDraft, keptGym, needsIntake } from '../db/intake';
import { getActiveRun } from '../db/runs';
import { db } from '../db/schema';
import type { Gym } from '../db/types';
import { isUntouched } from '../db/untouched';
import { getActiveSession } from '../db/workouts';
import { finishFirst } from '../lib/finishFirst';

/** Why a restore must wait (a workout or a run going on), or null (PLAN 1.8). Throws if it cannot tell. */
export const whyRestoreWaits = async (): Promise<string | null> => finishFirst({ workout: !!(await getActiveSession()), run: !!(await getActiveRun()) }, 'restore');

/** Nothing on this phone yet but the gym the first start made. */
export const phoneIsNew = (): Promise<boolean> => isUntouched(db);

/** What a restore from the welcome screen leaves to do: nothing, or the questions, without the ones the restored gym answers. */
export type AfterWelcome = { answered: true } | { answered: false; gym?: Gym };

/**
 * After a restore from the welcome screen. Answered when the backup answers for this person (the app's own
 * rule, needsIntake), so the questions are over (the restore itself dropped their draft; one left by a
 * Merge that brought no answers goes here). Else they are still to answer, about everything but `gym`.
 */
export async function afterWelcomeRestore(): Promise<AfterWelcome> {
  // The restore is done whatever happens here: a read that fails goes home, where IntakeGate asks again.
  if (await needsIntake().catch(() => false)) {
    // A backup with no gym at all: the first gym is made again, for the questions to set up.
    await startDb().catch(() => undefined);
    const gym = await keptGym().catch(() => undefined);
    return { answered: false, ...(gym ? { gym } : {}) };
  }
  await clearIntakeDraft();
  return { answered: true };
}
