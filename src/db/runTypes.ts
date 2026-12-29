// A saved run (PLAN 4.x, SPEC 12): its points, gaps and splits. Split out of types.ts (size limit); types.ts re-exports it.
/** [lat, lng, t (ms), accuracy (m)] */
export type RunPoint = [number, number, number, number];

export type Run = {
  id: string;
  startedAt: number;
  endedAt?: number;
  type: string;
  goal?: string;
  movingSec: number;
  elapsedSec: number;
  distanceM: number;
  points: RunPoint[];
  gaps: Array<[number, number]>;
  shifts?: Array<[number, number]>; // PLAN 4.4f, additive: the `gaps` that only moved the GPS estimate (no GPS lost): drawn solid
  /** Moving seconds of each finished split, in order. */
  splits: number[];
  /**
   * PLAN 4.3, additive: the splits (1 based) that hold distance carried without time (a bridged GPS
   * gap, the end of an auto pause nobody could time). Their seconds are too short to be shown as a split time.
   */
  splitGaps?: number[];
  /** PLAN 4.3, additive: the unit the splits were cut in. Rows without it (none shipped) read as the profile's unit. */
  splitUnit?: 'km' | 'mi';
  /** Additive (Dec 26): location was off, so the clock ran by itself: only the time is known. Absent on older rows. */
  timeOnly?: true;
  /** PLAN 4.3, additive: the part of distanceM covered while time counted; the only distance an average pace may use. */
  timedM?: number;
  /**
   * PLAN 4.4a, additive: moving seconds counted with no distance of their own (the first seconds of
   * a GPS gap, which the clock on the screen had already shown; since RUN15 only the time
   * before the track of a run that started with location off). An average pace leaves them out.
   */
  heldSec?: number;
  /**
   * TF1 DECISION Dec 11, additive: where the moving clock stood for an auto pause, as pairs of point
   * timestamps like `gaps` ([the point before, the point after]). No best effort or ghost time spans
   * one. Absent on rows from before it (the app cannot tell where they paused, lib/run/pausedOld.ts).
   */
  autoPauses?: Array<[number, number]>;
  city?: string;
  country?: string;
  ghostOfRunId?: string;
  intervalPreset?: string;
};
