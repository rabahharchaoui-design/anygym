// Auto pauses and the effort math (TF1 DECISION Dec 11, SPEC 0 "no bad data", 12.9). Pure.
// A new run saves where its clock stood for an auto pause (Run.autoPauses) and no best effort or
// ghost time spans one (efforts.ts). A row from before that has no such list: the app cannot tell
// where it paused, so when its clock stood for an auto pause at all, its best efforts and its ghost
// race are withheld. Nothing is guessed and no stored run is changed.
import type { Run } from '../../db/types';
import { dashedGaps } from '../gps';

/**
 * Seconds of stood clock an old row may show before it counts as auto paused: float noise, and the
 * few seconds a cold start's settling fixes are counted twice (held time inside the first step).
 */
export const STOOD_TOLERANCE_SEC = 5;

type Row = Pick<Run, 'points' | 'gaps' | 'shifts' | 'movingSec' | 'heldSec' | 'autoPauses'>;

/**
 * How long the clock stood while the track went on (no gap, no pause by hand between two points), in
 * seconds: the time of every continuous step less the moving time that had distance. Time held with
 * no distance (the first seconds of a GPS gap, a cold start) lies outside those steps and is left out.
 */
export function stoodSec(run: Row): number {
  const breaks = new Set(dashedGaps(run.gaps, run.shifts ?? []).map(([a, b]) => `${a}:${b}`));
  const times = run.points.map((p) => p[2]).filter(Number.isFinite).sort((a, b) => a - b);
  let continuousMs = 0;
  for (let i = 1; i < times.length; i++) {
    if (!breaks.has(`${times[i - 1]}:${times[i]}`)) continuousMs += times[i]! - times[i - 1]!;
  }
  return continuousMs / 1000 - (run.movingSec - (run.heldSec ?? 0));
}

/**
 * True when this run may set or hold no best effort and race no ghost: a row from before auto pauses
 * were saved whose clock stood for one. A new row (it has the list, even empty) never is.
 */
export const effortsWithheld = (run: Row): boolean => !Array.isArray(run.autoPauses) && stoodSec(run) > STOOD_TOLERANCE_SEC;

/** The auto pauses the effort math breaks at (none on an old row: withheld instead). */
export const pausesOf = (run: Pick<Run, 'autoPauses'>): ReadonlyArray<readonly [number, number]> => run.autoPauses ?? [];
