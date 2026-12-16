// The finish screen's whole set of badge rules (PLAN M18a, 5.3): the M18 rules in db/finishEarned.ts
// and the gym badges (db/gymBadges.ts: Hotel hero, Iron week, Plate master). Imported only by the
// finish screen's files, so the gym rules stay in its download, never in the first one; useFinish
// reaches `awardSaved` through FinishScreen's file (fetched while a workout is open).
import { awardOnSave } from '../db/finishEarned';
import { gymBadges } from '../db/gymBadges';

/** The extra rules the finish screen's read hands to workoutEarned. */
export const finishMoreBadges = gymBadges;

/** Finish's award on save with every rule. Never throws (awardOnSave). */
export const awardSaved = (sessionId: string) => awardOnSave(sessionId, undefined, gymBadges);
