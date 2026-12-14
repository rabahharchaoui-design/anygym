// What earns XP and how much (PLAN 5.2, SPEC 17: "points for each workout, sets completed, PRs,
// runs, new cities, Level ups accepted"). SPEC names the things, not the amounts: these are the
// amounts, tuned so a normal week (3 workouts of about 15 working sets) earns about 525 XP and moves
// the bar every time (levels.ts). Badges are not on SPEC's list and earn nothing.

/** A workout that counts (lib/streak countsAsWorkout: finished in the app, a working set; Quick included). */
export const XP_WORKOUT = 100;
/** Each working set of a counted workout (warm ups never count)... */
export const XP_PER_SET = 5;
/** ...up to this many a workout, so tapping through empty sets cannot farm points. */
export const XP_SETS_CAP = 30;
/** Each new lift record: one per lift, the finish screen's PR rows (the one record rule). */
export const XP_PR = 50;
/** A finished run long enough to measure (lib/run runVerdict 'ok'). */
export const XP_RUN = 100;
/** Each whole kilometre of a measured run... */
export const XP_PER_KM = 10;
/** ...up to this many a run. */
export const XP_KM_CAP = 25;
/** Each run record the run summary showed (lib/run recordMoments, as of that run). */
export const XP_RUN_RECORD = 50;
/** The first counted workout or measured run in a town (the gym's town or the run's, never the phone's location). */
export const XP_CITY = 100;
/** A Level up card used (its raises kept), once per card. */
export const XP_LEVEL_UP = 50;
