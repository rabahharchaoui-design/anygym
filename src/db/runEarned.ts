// What a finished run earned in badges (PLAN 5.3): 5K, 10K and half marathon (lib/badges/runRules.ts),
// stored through the same once ever write as a workout's (db/badges.ts awardBadges), dated with the
// run's save (its endedAt) and keyed by the run's id, so the run summary shows them again after a
// reload and a backup carries them. Like a workout's finish (finishEarned.ts), the award happens on
// the save and again on the summary's read (the save's write may not have landed): never twice.
// Nothing is awarded for a run still going.
import type { EarnedBadge } from '../lib/badges/award';
import { runBadgesEarned } from '../lib/badges/runRules';
import { measurableRuns } from '../lib/run/records';
import { effortsWithheld } from '../lib/run/pausedOld';
import { awardBadges, badgesOfSession } from './badges';
import { db as defaultDb, type AnyGymDB } from './schema';

/** The run's badges, the new ones stored now (never twice). Empty for a run not finished or not found. */
export async function runBadges(runId: string, db: AnyGymDB = defaultDb): Promise<EarnedBadge[]> {
  const run = await db.runs.get(runId);
  if (!run || run.endedAt === undefined) return [];
  const earned = runBadgesEarned({ measured: measurableRuns([run]).length === 1, withheld: effortsWithheld(run), distanceM: run.distanceM });
  // A write that fails (a full phone) never hides the saved run: the next read awards them.
  await awardBadges(earned, run.id, run.endedAt, db).catch(() => undefined);
  return badgesOfSession(run.id, db);
}

/** The run's award on its save (runEngine end). Never throws: a failure leaves the run as it is. */
export async function awardRunOnSave(runId: string, db: AnyGymDB = defaultDb): Promise<void> {
  await runBadges(runId, db).catch(() => undefined);
}
