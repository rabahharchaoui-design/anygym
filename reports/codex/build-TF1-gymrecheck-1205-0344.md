STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-gymrecheck
Branch: codex-build-TF1-gymrecheck-1205-0344 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-gymrecheck-1205-0344
Changes:  3 files changed, 46 insertions(+), 3 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  481 passed | 1 skipped (482);Tests  5725 passed | 123 expected fail | 2 skipped (5850);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6730 tests: 83 failed, 674 skipped, 5973 passed (1.3h) (81 min) Rerun of the 83 failed: 41 passed on a second try (flaky), 42 fail again Of the 42: 31 fail the same way before this change (codex-build-TF1-gymrecheck-1205-0344^ at 3e37742f), 11 are NEW Of the 11 new: 9 also fail at least once in 5 runs before this change (flaky there too), 2 are NEW for real RESULT: FAIL (2 new Playwright failures) 
Tests: FAIL (2 new Playwright failures)
New failures:
  iPhone 15|tests/verify-4.4g.spec.ts|4.4g Back to the list never leaves the workout › a double tap on Back to the list (250 ms apart) stays on the list
  iPhone SE|tests/art-3.6h.spec.ts|3.6h art pack › effects: each one runs with p90 under 20 ms
Finished Dec 05 09:48, 143 min in all

## Codex notes
TF1 gym recheck: [unit test](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-tfa-gymrecheck.test.ts:7) and [phone spec](/Users/rabah/projects/anygym-codex-build/tests/gyms-3.9.spec.ts:231); fix in [gymSwitch.ts](/Users/rabah/projects/anygym-codex-build/src/lib/gymSwitch.ts:91) rechecks swap candidates after “Nothing fits” and preserves that state when no candidate exists. Focused unit tests pass.

The build passed, and both proof tests reproduced the reported failure before the fix. The full Vitest run did **not** pass: 10 tests failed, mostly on timeouts, during heavy concurrent load. A reduced-worker retry also timed out and was stopped. The phone helper returned incomplete post-fix results without pass counts or failure details, so phone acceptance remains unverified.

The change is **not ready for handoff** until the full suite and phone checks pass. No commit was made.
## Fix round (Dec 06 15:50)
Codex made no changes. Left for Claude's review.
