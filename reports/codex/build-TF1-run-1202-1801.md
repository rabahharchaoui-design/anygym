STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-run
Branch: codex-build-TF1-run-1202-1801 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-run-1202-1801
Changes:  16 files changed, 294 insertions(+), 27 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  474 passed | 1 skipped (475);Tests  5689 passed | 121 expected fail | 2 skipped (5812);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6687 tests: 179 failed, 661 skipped, 5847 passed (1.1h) (68 min) Rerun of the 179 failed: 23 passed on a second try (flaky), 156 fail again Of the 156: 145 fail the same way before this change (codex-build-TF1-run-1202-1801^ at 7ad63d41), 11 are NEW Of the 11 new: 4 also fail at least once in 5 runs before this change (flaky there too), 7 are NEW for real RESULT: FAIL (7 new Playwright failures) 
Tests: FAIL (7 new Playwright failures)
New failures:
  320 floor|tests/codex-tfa-read-errors.spec.ts|run setup read failure can be retried before starting the chosen distance @matrix
  Galaxy compact|tests/codex-tfa-read-errors.spec.ts|run setup read failure can be retried before starting the chosen distance @matrix
  Pixel 7|tests/codex-tfa-read-errors.spec.ts|run setup read failure can be retried before starting the chosen distance @matrix
  Small Android|tests/codex-tfa-read-errors.spec.ts|run setup read failure can be retried before starting the chosen distance @matrix
  iPhone 15|tests/codex-tfa-read-errors.spec.ts|run setup read failure can be retried before starting the chosen distance @matrix
  iPhone 17 Pro Max|tests/codex-tfa-read-errors.spec.ts|run setup read failure can be retried before starting the chosen distance @matrix
  iPhone SE|tests/codex-tfa-read-errors.spec.ts|run setup read failure can be retried before starting the chosen distance @matrix
Finished Dec 02 21:23, 115 min in all

## Codex notes
**M19d is preserved but not ready for handoff.** An external process committed the work as `70dce9e2` on `codex-build-M19d-1202-1347` and switched this folder to `codex-build-TF1-run-1202-1124` while I was waiting. I did not create that commit. The M19d branch is now checked out at `/Users/rabah/projects/anygym-cverify-M19d`, outside this session’s writable roots.

The work covers the Today, Run, Plan, exercise, picker and empty-state layouts; shorter coach and plan text; keyboard viewport sizing; and the associated unit and phone tests. Changes span `data/plans`, `src/components`, `src/hooks`, `src/lib`, `src/screens`, `src/ui`, and `tests`.

The latest completed **Vitest run passed**: 5,646 passed, 128 existing expected failures, two skipped. The production build and scans passed. Completed phone batches included 449 passing Today/Quick checks, 362 passing workout/layout checks, and a passing 73-test live-run rerun. Earlier phone runs had failures, including an interrupted preview server; the reported focused failures passed on rerun.

**Unfinished:** the final picker and workout regression request did not produce a result within the requested wait, and not every spec covering a changed screen has a completed passing result. The full phone suite therefore has not been shown green. I cleaned up the handoff files in the original folder; the branch switch means I could not continue the work or verify the outstanding batch in the preserved checkout.
## Fix round (Dec 03 05:51),  3 files changed, 18 insertions(+), 7 deletions(-)
- **All seven phone-profile failures:** Updated [PlansScreen.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/plans/PlansScreen.tsx) to keep saved generated plans visible and selectable after choosing a curated plan.
- **Verification:** All seven requested phone tests passed. The production build passed.
### Full suite after the fix
Vitest: Test Files  474 passed | 1 skipped (475);Tests  5689 passed | 121 expected fail | 2 skipped (5812);
Playwright: 6687 tests: 168 failed, 661 skipped, 5858 passed (1.1h) (69 min)
Rerun of the 168 failed: 29 passed on a second try (flaky), 139 fail again
Of the 139: 132 fail the same way before this change (7ad63d411e506eb71f64bb4b59100e11412fc873 at 7ad63d41), 7 are NEW
Of the 7 new: 3 also fail at least once in 5 runs before this change (flaky there too), 4 are NEW for real
RESULT: FAIL (4 new Playwright failures)
New failures:
  iPhone 15|tests/verify-4.3.spec.ts|4.3 live run, miles › a Distance run shows calm progress and says when the goal is reached; miles on a phone set to miles
  iPhone 17 Pro Max|tests/verify-4.3.spec.ts|4.3 live run, miles › a Distance run shows calm progress and says when the goal is reached; miles on a phone set to miles
  iPhone SE|tests/verify-1.1.spec.ts|1.1 verify: network, shots, break
  iPhone SE|tests/verify-4.3.spec.ts|4.3 live run, miles › a Distance run shows calm progress and says when the goal is reached; miles on a phone set to miles
Finished Dec 03 05:51, 116 min in all
Still failing after the one fix round: left for Claude's review, no more Codex rounds.
