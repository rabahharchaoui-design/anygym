STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-toastdock
Branch: codex-build-TF1-toastdock-1207-0448 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-toastdock-1207-0448
Changes:  1 file changed, 25 insertions(+)
Vitest (whole suite in Codex's copy): Test Files  491 passed | 1 skipped (492);Tests  5787 passed | 123 expected fail | 2 skipped (5912);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6847 tests: 74 failed, 689 skipped, 6084 passed (1.4h) (82 min) Rerun of the 74 failed: 42 passed on a second try (flaky), 32 fail again Of the 32: 23 fail the same way before this change (codex-build-TF1-toastdock-1207-0448^ at e98ef0cf), 9 are NEW Of the 9 new: 6 also fail at least once in 5 runs before this change (flaky there too), 3 are NEW for real RESULT: FAIL (3 new Playwright failures) 
Tests: FAIL (3 new Playwright failures)
New failures:
  iPhone 15|tests/codex-week-paused-run-location.spec.ts|paused run map shows fresh location, drops stale location, and recovers on a new fix @matrix
  iPhone 15|tests/verify-1.10.spec.ts|fidelity: 5 day split day 1 viewer + workout
  iPhone 17 Pro Max|tests/import-2.0c.spec.ts|a touched import weight is never dropped by a unit change in another tab: Save waits until it is put back @matrix
Finished Dec 07 11:51, 150 min in all

## Codex notes
TF1: [toast regression test](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-toast-over-dock.spec.ts:5) — the overlap no longer reproduces; the existing dock offset is in [WorkoutScreen.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/workout/WorkoutScreen.tsx:54). No app code was changed.

The normal phone regression passed, and `npm run build` passed. The first expected-failure run did not identify where the test failed, so it did not establish a geometry failure.

The full Vitest run **did not pass**: 5,780 tests passed and seven unrelated plan-generation tests timed out. A reduced-worker rerun also timed out; it and an isolated retry were stopped before completion. The full unit suite remains unverified.
## Fix round (Dec 11 15:52)
Codex made no changes. Left for Claude's review.
