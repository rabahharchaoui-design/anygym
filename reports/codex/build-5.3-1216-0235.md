STATUS: HANDLED by Claude Dec 16: NOT MERGED. Codex itself says the item is unfinished (two files of run distance rules not connected to the app). 5.3 is built by Claude on build-5.3 with the open questions decided (PLAN 5.3 line).
# Codex backup build of PLAN item 5.3
Branch: codex-build-5.3-1216-0235 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-5.3-1216-0235
Changes:  2 files changed, 33 insertions(+)
Vitest (whole suite in Codex's copy): Test Files  595 passed | 1 skipped (596);Tests  6564 passed | 98 expected fail | 2 skipped (6664);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8230 tests: 33 failed, 1008 skipped, 7189 passed (1.4h) (86 min) Rerun of the 33 failed: 24 passed on a second try (flaky), 9 fail again Of the 9: 8 fail the same way before this change (codex-build-5.3-1216-0235^ at 8969f843), 1 are NEW Of the 1 new: 1 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
**PLAN item 5.3 is unfinished and is not ready for handover.** The brief identifies conflicting workout and streak thresholds and unresolved rules for Iron Week, city identity, and Plate Master. I asked for those decisions but have not received answers.

I added standalone run-distance eligibility rules in [runRules.ts](/Users/rabah/projects/anygym-codex-build/src/lib/badges/runRules.ts) and seven boundary tests in [runRules-5.3.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/badges/__tests__/runRules-5.3.test.ts). The rules are **not connected to the app**. The remaining badges, persistence, celebration, trophy-case changes, and Playwright coverage are unfinished.

Verification:

- The new tests passed, and `npm run build` passed.
- `npx vitest run` finished with 10 timeouts in eight existing focus and history test files; 587 files passed. A lower-concurrency retry was stopped before completion.
- The phone-test request was picked up, but no result had appeared when I stopped waiting. I did **not** complete the requested 25-minute wait or verify the phone tests.

No commit was made.