STATUS: FAILED (not handed over: FAIL (Vitest failures))
# Codex backup build of PLAN item GQA35weekgoal
Branch: codex-build-GQA35weekgoal-1230-2243 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA35weekgoal-1230-2243
Changes:  4 files changed, 56 insertions(+), 7 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  1 failed | 750 passed | 1 skipped (752);Tests  1 failed | 8170 passed | 96 expected fail | 2 skipped (8269);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 10227 tests: 109 failed, 1361 skipped, 8757 passed (2.8h) (170 min) Rerun of the 109 failed: 71 passed on a second try (flaky), 38 fail again Of the 38: 13 fail the same way before this change (codex-build-GQA35weekgoal-1230-2243^ at db3b1fe7), 25 are NEW Of the 25 new: 9 also fail at least once in 5 runs before this change (flaky there too), 16 are NEW for real RESULT: FAIL (Vitest failures) 
Tests: FAIL (Vitest failures)

## Codex notes
Fixed the week goal on Today. While the active plan is unread, the week line keeps its empty loading slot; after **Try again**, it reads the plan’s goal immediately.

The regression test is [codex-gqa35-week-goal.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-gqa35-week-goal.spec.ts:6). Before the fix, it failed on all seven phone profiles: expected no `of 3 this week` text, but received `0 of 3 this week`.

The fix is in [TodayScreen.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/TodayScreen.tsx:308), [WeekGoal.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/today/WeekGoal.tsx:76), and [useWeekGoal.ts](/Users/rabah/projects/anygym-codex-build/src/hooks/useWeekGoal.ts:10).

- The four requested phone specs passed: **115 tests**. The strengthened regression test also passed separately on all seven profiles.
- The unit suite passed with two workers: **751 files passed, one skipped**. An earlier concurrent run had four timeouts.
- `npm run build` passed.

The full phone suite was not run. `gh issue view 35` could not reach GitHub, so the supplied issue details were used. Changes remain uncommitted on the assigned branch.