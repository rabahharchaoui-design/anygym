// The four run types and how the screens say them (SPEC 12.1). Its own tiny file so History's
// list can name a run without the start screen's setup code (goal.ts re-exports it).
export type RunType = 'free' | 'distance' | 'time' | 'intervals';

export const RUN_TYPES: ReadonlyArray<{ value: RunType; label: string }> = [
  { value: 'free', label: 'Free run' },
  { value: 'distance', label: 'Distance' },
  { value: 'time', label: 'Time' },
  { value: 'intervals', label: 'Intervals' },
];

/** What a run with location off is called on its summary, its History row and its detail (SPEC 12.2): only its time was kept. */
export const TIMED_RUN = 'Timed run';

/**
 * The goal of a run with location off, as its record holds it: "Goal: 30 min". Of an interval run only the
 * type is stored, so only that is said; a run with no goal says nothing.
 */
export const timedGoal = (run: { type: string; goal?: string }): string | null => (run.type === 'intervals' ? 'Intervals' : run.goal ? `Goal: ${run.goal}` : null);

/** The run type as the screens say it. Anything else is just "Run" (never a raw stored word). */
export const runLabel = (type: string): string => RUN_TYPES.find((t) => t.value === type)?.label ?? 'Run';
