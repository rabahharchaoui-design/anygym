STATUS: HANDLED Dec 1: verified against the code (reports/codex/review-batch-1201.md, Table B in the session notes); the real points are PLAN item R7, files with no findings need nothing.
Grok Build honesty audit, written Nov 30 10:51 at bc5973d1. A second opinion, not orders: SPEC.md wins.

I'll audit only what's already built, starting with the spec, the plan, and the newest reports so I don't repeat known findings.

The newest honesty reports already flag the level-up rep sentence and two run-record timing bugs. I'll read the honesty rules and hunt for new places the app shows a number it cannot back up.

I'll verify the three open honesty candidates against the code and the newest reports, then write only findings that are still real.

# Grok honesty audit

- MAJOR `src/lib/coach/recovery.ts:67` — Last week you train 8 lifts and tap Hard only on squat and bench. The other six never get an Easy/Good/Hard tap (that chip is optional). Today’s lighter-week card says “Most lifts felt hard last week” and offers about 10% less and one fewer set on the lifts you trained. `most` is checked against the taps only (`most(2, 2)`), so the six untapped lifts disappear. Smallest fix: require Hard to be most of the lifts trained that week (`ofWeek.length`). With fewer than two rated lifts, show no hard deload.
- MINOR `src/lib/coach/recovery.ts:149` — Bench for three workouts, asked for 8–12: 185×8, then 190×7, then 195×6. Those estimates sit within 1% (about 234), so the plateau card appears. Its title says the lift “has been stuck around 195 lb for 3 workouts.” 195 lb was the last workout only. Smallest fix: quote that weight only when all three workouts used it. When the loads differ, do not name one weight for all three.
- MAJOR `src/db/finishEarned.ts:90` — You finish Day 1 of a generated plan (a push day) at 10,000 lb lifted, rebuild Your plan as a different split, and finish the new Day 1 (a leg day) at 15,000 lb. The finish screen says “+50% vs last time.” Both days are stored as day `"1"`, and `samePlanFamily` (`src/data/planFamily.ts:17`) is true for every pair of `mine-` ids, so the exercise lists are never compared. Smallest fix: for this percent only, call two generated plans the same day only when the plan id (or that id’s tuned base) is the same, or when the working-set exercise ids match. Keep `samePlanFamily` for schedule carry.
