// The three PLAN 5.3 badges a finished run earns (SPEC 17: 5K, 10K, half marathon). Pure. G's
// decisions (Dec 16, build brief 5.3): a finished run long enough to measure (lib/run runVerdict
// 'ok', the same rule XP uses: db/xp.ts measurableRuns) whose measured distance is at least
// 5.000 km, 10.000 km or 21.0975 km. A longer run earns every shorter one too (award.ts keeps only
// those not owned yet). Never from a run whose best efforts are withheld (lib/run/pausedOld: an old
// row whose clock stood for an auto pause it cannot place). Runs have no import path today; a run
// marked imported would earn nothing all the same.
import type { RunBadgeId } from './catalog';

/** Metres each run badge needs, shortest first. The half is the standard 21.0975 km (lib/run/records HALF_MARATHON_M). */
export const RUN_BADGE_METERS: ReadonlyArray<readonly [RunBadgeId, number]> = [
  ['5k', 5_000],
  ['10k', 10_000],
  ['half-marathon', 21_097.5],
];

/** One saved run, as the run badges read it (db/runEarned.ts builds it). */
export type RunBadgeFact = {
  /** Finished and long enough to measure (lib/run measurableRuns). */
  measured: boolean;
  /** Its best efforts are withheld (lib/run effortsWithheld). */
  withheld: boolean;
  imported?: boolean;
  /** The stored, measured distance in metres. */
  distanceM: number;
};

/** The run badges this run qualifies for, shortest first (owned ones included). */
export function runBadgesEarned(run: RunBadgeFact): RunBadgeId[] {
  if (!run.measured || run.withheld || run.imported || !Number.isFinite(run.distanceM)) return [];
  return RUN_BADGE_METERS.filter(([, m]) => run.distanceM >= m).map(([id]) => id);
}
