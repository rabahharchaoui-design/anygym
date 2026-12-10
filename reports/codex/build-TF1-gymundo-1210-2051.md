STATUS: HANDLED by Claude Dec 11: code review APPROVE (Undo of a unit switch restores only the five fields it wrote and refuses with a message if any was edited since; keeps equipmentCheckedAt and W4cable keys). NOT merged: its PASS is for a base before W4cable and M19d, so it needs a fresh suite on e7e523d8 and Grok review; see review-batch-1211.md
# Codex backup build of PLAN item TF1-gymundo
Branch: codex-build-TF1-gymundo-1210-2051 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-gymundo-1210-2051
Changes:  5 files changed, 135 insertions(+), 17 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  525 passed | 1 skipped (526);Tests  6057 passed | 117 expected fail | 2 skipped (6176);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 7308 tests: 18 failed, 848 skipped, 6442 passed (1.3h) (76 min) Rerun of the 18 failed: 15 passed on a second try (flaky), 3 fail again Of the 3: 1 fail the same way before this change (codex-build-TF1-gymundo-1210-2051^ at 610e968a), 2 are NEW Of the 2 new: 2 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
TF1: [gym-unit-undo-tf1.test.ts](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/gym-unit-undo-tf1.test.ts) — [equipment.ts:122](/Users/rabah/projects/anygym-codex-build/src/db/equipment.ts:122) now preserves later color and name changes, and refuses Undo without changing anything if unit-dependent equipment was edited; regression tests pass.

The switch now captures its before-and-after records transactionally. The Settings hook and screen were updated to use that snapshot and show a plain message when Undo cannot be separated safely. A [phone regression spec](/Users/rabah/projects/anygym-codex-build/tests/gym-unit-undo-tf1.spec.ts) covers the color choice at 393×852.

`npx vitest run` passed: 6,057 tests passed, with 117 existing expected failures and 2 skips. `npm run build` passed. The targeted phone tests passed, as did separate retries of two specs that timed out in a larger run.

**Phone verification remains incomplete:** the broader 96-spec batch stopped at the helper’s 20-minute limit after 30 specs. Its import and CSP timeouts passed on retry, and the remaining specs directly exercising the changed controls passed, but the full broad batch has not completed. No commit was made.