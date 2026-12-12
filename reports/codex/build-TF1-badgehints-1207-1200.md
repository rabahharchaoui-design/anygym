STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-badgehints
Branch: codex-build-TF1-badgehints-1207-1200 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-badgehints-1207-1200
Changes:  4 files changed, 29 insertions(+), 6 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  493 passed | 1 skipped (494);Tests  5809 passed | 123 expected fail | 2 skipped (5934);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6896 tests: 70 failed, 689 skipped, 6137 passed (1.3h) (81 min) Rerun of the 70 failed: 43 passed on a second try (flaky), 27 fail again Of the 27: 22 fail the same way before this change (codex-build-TF1-badgehints-1207-1200^ at 57af1c4f), 5 are NEW Of the 5 new: 4 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  Small Android|tests/plans.spec.ts|long names are fully readable: list title and exercise name wrap, the exercise view fits @matrix
Finished Dec 07 21:45, 133 min in all

## Codex notes
The TF1 badge hint fix is implemented but **not ready for handover** because full verification did not pass.

- TF1: [progress proof test](/Users/rabah/projects/anygym-codex-build/src/lib/badges/__tests__/progress-m18c-pages.test.ts:60); fixed the locked start-window copy in [progress.ts](/Users/rabah/projects/anygym-codex-build/src/lib/badges/progress.ts:9). The proof reproduced the old wording before the fix and passes now.

Added award-boundary coverage in [badges-m18a.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/badges/__tests__/badges-m18a.test.ts:79) and locked-hint, earned-date, and layout checks in [badges-m18c.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/badges-m18c.spec.ts). The targeted badge tests passed: 24 tests. The build passed.

The full Vitest run had 11 unrelated timeouts and one draft-persistence assertion failure; that assertion passed on its own. A reduced-worker rerun timed out on another unrelated test and was stopped. Two phone-helper reports named the spec but gave no pass counts or failure details, so the phone result remains unverified. The handoff files were cleared. No commit was made.
## Fix round (Dec 12 02:16)
Codex made no changes. Left for Claude's review.
