/** The one quiet honest line under every intake button (PLAN 3.3 f): the answers are local data. */
export const STAYS_HERE = 'Stays on this phone.';
/** A redo with no plan to use: nothing is saved before the button. */
export const REDO_UNSAVED = 'Your answers are saved when you tap Done.';
/** A redo could not read what it starts from (SPEC 13.1): said with Try again, never an empty set of questions. */
export const ANSWERS_READ_FAILED = 'Could not read your saved answers';
/** The same promise, whole, on the first screen. */
export const STAYS_HERE_FIRST = 'Your answers stay on this phone.';

/** The first screen's line, and what stands there once a backup is restored with questions left (issue 21): what is left, on the same one line. */
export const WELCOME_LINE = 'Train in any gym. About 2 minutes.';
export const RESTORED_LINE = { gym: 'Backup restored. Next: goal, level, days.', noGym: 'Backup restored. Next: goal, gym, days.' } as const;

/** PLAN 3.6f: said on a focus choice the app has no sure exercise for yet, before it is picked. Short on purpose: it stays whole in a half width tile at large text. */
export const NOT_YET = 'None yet';

/** Issue 20: under a focus area's grey Done, until a part is picked. */
export const PICK_A_PART = 'Pick at least one part';

/** PLAN 3.6f: what Whole body balance is, on its tile. Picking nothing is the same plan, so the tile is lit then too (one control, no second line saying so). */
export const BALANCE_HINT = 'Even plan, no extra work';
