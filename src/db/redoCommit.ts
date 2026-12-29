// "Use this plan" at the end of a redo (Settings, Answer the questions again, Schedule, Focus areas):
// the one moment a redo writes anything but its own draft. The answers, the unit, the gym, the plan
// built and the plan in use land in one transaction: all of it, or none of it.
import type { IntakeAnswers } from '../lib/intake/funnel';
import { saveIntake } from './intake';
import { choosePlanUndoable } from './planState';
import { saveGeneratedPlan } from './savedPlans';
import { db as defaultDb, type AnyGymDB } from './schema';
import { writeFreeingRoom } from './writeFreeingRoom';

export type RedoCommit = {
  answers: IntakeAnswers;
  /** What the redo started from (redoStart): the gym changes only where the answers differ from it. */
  start?: IntakeAnswers;
  /** The plan to use; none when no plan fits (Done): only the answers are saved. */
  planId?: string;
  /** Its definition, when it was built from these answers. */
  generated?: Record<string, unknown>;
};

export async function commitRedo({ answers, start, planId, generated }: RedoCommit, db: AnyGymDB = defaultDb, now = Date.now()): Promise<Awaited<ReturnType<typeof choosePlanUndoable>> | null> {
  return writeFreeingRoom(db, [db.profile, db.gyms, db.sessions, db.sets, db.tombstones, db.plans, db.planState], async () => {
    await saveIntake(answers, db, now, start ? { start } : {});
    if (!planId) return null;
    if (generated) await saveGeneratedPlan(generated, db, now);
    return choosePlanUndoable(planId, db, now);
  });
}
