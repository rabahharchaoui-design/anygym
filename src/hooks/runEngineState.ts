// What the run engine shows the screens (runEngine.ts). Split out of runEngine.ts (size limit); unchanged.
import type { Run } from '../db/types';
import type { DistanceUnit } from '../lib/intake/answers';
import type { LiveRun } from '../lib/run';
import type { WakeState } from './runWake';

export type FinishedRun = { run: Run; unit: DistanceUnit };

export type EngineState = {
  /** False until the phone was asked once whether a run was still going. */
  ready: boolean;
  live: LiveRun | null;
  /** The run that just ended, for the summary, until it is dismissed. */
  finished: FinishedRun | null;
  wake: WakeState;
  /** The end could not be saved: the run is still there, paused, to try again. */
  saveFailed: boolean;
  /** PLAN 4.4b (3): the last save during the run failed; it is tried again every 5 s until one lands. */
  autosaveFailed: boolean;
  /**
   * Audit MAJOR (RUNread): the phone could not be asked whether a run was still going. One may be
   * saved there, so Start waits until restore() is tried again and succeeds: a new run never writes
   * over it.
   */
  readFailed: boolean;
  /** TF1-run: Discard of the finished run could not delete it: the summary stays, Discard tries again. */
  discardFailed: boolean;
  /** TF1: End is being saved: the stopped run shows, its controls out of use, until the write settles. */
  ending: boolean;
};
