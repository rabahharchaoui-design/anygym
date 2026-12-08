STATUS: HANDLED by Claude Dec 8: MERGE AFTER FIXES (the sheet must close even when the profile write fails) and Grok review, see review-batch-1208.md
# Codex backup build of PLAN item TF1-weekdismiss
Branch: codex-build-TF1-weekdismiss-1206-1200 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-weekdismiss-1206-1200
Changes:  7 files changed, 58 insertions(+), 7 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  488 passed | 1 skipped (489);Tests  5779 passed | 120 expected fail | 2 skipped (5901);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6829 tests: 59 failed, 689 skipped, 6081 passed (1.4h) (83 min) Rerun of the 59 failed: 36 passed on a second try (flaky), 23 fail again Of the 23: 20 fail the same way before this change (codex-build-TF1-weekdismiss-1206-1200^ at b8331ec0), 3 are NEW Of the 3 new: 3 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
**TF1 week dismiss is implemented but not ready for handover:** the full unit suite failed, and phone verification remains unconfirmed.

- **Bug:** [schedule-3.6f.test.ts](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/schedule-3.6f.test.ts:45); fix in [schedule.ts](/Users/rabah/projects/anygym-codex-build/src/db/schedule.ts:73) and [WeekScheduleSheet.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/today/WeekScheduleSheet.tsx:32). Closing the prompt now records the week on the profile, while manual picking and the next week’s automatic prompt remain available. The focused tests pass.

The change also updates the profile type, schedule logic and hook, and adds a phone regression in [verify-3.6f.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/verify-3.6f.spec.ts:277). The proof test was first confirmed to fail for the reported reason, then changed to a passing test.

`npm run build` passed. The full Vitest run had 7 failures in unrelated timing-sensitive focus tests; a reduced-worker rerun also encountered timeouts and was stopped. Two phone-helper requests returned no pass count or failure details, so phone tests cannot be reported as passed. No commit was made.