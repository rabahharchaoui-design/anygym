STATUS: TESTING (fix round committed, full suite running or queued; Claude: skip this item until it says NEW)
# Codex backup build of PLAN item TF1-pickschedule
Branch: codex-build-TF1-pickschedule-1203-1544 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-pickschedule-1203-1544
Changes:  6 files changed, 61 insertions(+), 4 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  476 passed | 1 skipped (477);Tests  5690 passed | 122 expected fail | 2 skipped (5814);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6673 tests: 145 failed, 669 skipped, 5859 passed (1.2h) (73 min) Rerun of the 145 failed: 43 passed on a second try (flaky), 102 fail again Of the 102: 97 fail the same way before this change (codex-build-TF1-pickschedule-1203-1544^ at 7002096d), 5 are NEW Of the 5 new: 4 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  Galaxy compact|tests/review-3.5i.spec.ts|grid is the default: 9 moving tiles, tap wrong and clear, hold for Fix, Approve saves the screen and brings the next 9 @matrix
Finished Dec 03 19:38, 123 min in all

## Codex notes
Both TF1 bugs are fixed, and their proof tests now pass as normal tests.

- [Cardio proof test](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-tfa-intake-cardio.test.ts): [planPick.ts:192](/Users/rabah/projects/anygym-codex-build/src/lib/intake/planPick.ts:192) routes a curated plan with unwanted cardio through the generated-plan path. **Passed.**
- [Kept-day recovery proof test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-kept-day-recovery.test.ts): [schedule.ts:29](/Users/rabah/projects/anygym-codex-build/src/db/schedule.ts:29) excludes the kept workout while counting earlier workouts of that day. **Passed.**

The recovery fix also changes [training.ts](/Users/rabah/projects/anygym-codex-build/src/db/training.ts) and [recovery.ts](/Users/rabah/projects/anygym-codex-build/src/lib/plan/recovery.ts) to carry session identity and finish time.

Verification: the full Vitest rerun passed with 5,690 tests passed, 122 expected failures, and 2 skipped; the build passed; and the phone helper reported no failures for the four requested specs. The initial full run was stopped after slow tests timed out under concurrent load; the reduced-worker rerun passed.

No commit was made.