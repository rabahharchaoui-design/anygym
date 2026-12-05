STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-gpswrap
Branch: codex-build-TF1-gpswrap-1204-1750 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-gpswrap-1204-1750
Changes:  2 files changed, 27 insertions(+), 2 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  480 passed | 1 skipped (481);Tests  5714 passed | 123 expected fail | 2 skipped (5839);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6696 tests: 78 failed, 674 skipped, 5944 passed (1.4h) (84 min) Rerun of the 78 failed: 39 passed on a second try (flaky), 39 fail again Of the 39: 27 fail the same way before this change (codex-build-TF1-gpswrap-1204-1750^ at 157b4c24), 12 are NEW Of the 12 new: 11 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  iPhone 17 Pro Max|tests/import-2.0c.spec.ts|a touched import weight is never dropped by a unit change in another tab: Save waits until it is put back @matrix
Finished Dec 05 00:58, 150 min in all

## Codex notes
- **TF1 GPS:** [proof test](/Users/rabah/projects/anygym-codex-build/src/lib/gps/__tests__/codex-tfa-gpswrap.test.ts:1); [fix](/Users/rabah/projects/anygym-codex-build/src/lib/gps/estimate.ts:67) wraps longitude differences and normalizes estimates. Both crossing directions pass and retain the expected distance.

The GPS tests and production build passed. The full Vitest suite passed with two workers and a longer timeout: 5,714 passed, 123 expected failures and 2 skipped. Earlier full runs each had an unrelated timing-sensitive failure. The phone helper reported no failures for `tests/verify-4.3.spec.ts`.

The change is uncommitted.
## Fix round (Dec 06 07:34)
Codex made no changes. Left for Claude's review.
