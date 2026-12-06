STATUS: HANDLED Dec 6: reviewed by Claude, not merged, FIX FIRST: no app code (Codex says fix blocked); the 3 it.fails fail for the stated reason, but the branch edits the existing extraSets.test.ts (global vi.mock of react plus a copy of test 1 of codex-tf1-stale-delete.test.ts): keep codex-tf1-stale-delete.test.ts only.
# Codex backup build of PLAN item TF1-staledelete
Branch: codex-build-TF1-staledelete-1205-0520 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-staledelete-1205-0520
Changes:  2 files changed, 105 insertions(+), 2 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  481 passed | 1 skipped (482);Tests  5726 passed | 126 expected fail | 2 skipped (5854);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6727 tests: 74 failed, 674 skipped, 5979 passed (1.4h) (84 min) Rerun of the 74 failed: 38 passed on a second try (flaky), 36 fail again Of the 36: 30 fail the same way before this change (codex-build-TF1-staledelete-1205-0520^ at 3e37742f), 6 are NEW Of the 6 new: 6 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
**TF1 remains unfixed.** The deletion manager does not expose whether this call actually deleted the set; Undo availability can expire independently. Moving the marker write after the delete also creates a window where the delete is durable but its row marker is not. A complete fix needs coordination with the delete and Undo code that this job excludes.

TF1 — Proof tests: [extraSets.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/extraSets.test.ts) and [codex-tf1-stale-delete.test.ts](/Users/rabah/projects/anygym-codex-build/src/screens/workout/__tests__/codex-tf1-stale-delete.test.ts); **fix: blocked**, no app code changed; three expected failures reproduce the bug.

The focused checks passed with 20 passing tests and those three expected failures. `npm run build` passed. The full Vitest run was interrupted after unrelated tests timed out; two of those tests passed when rerun separately. Phone checks reported no failures in the listed groups, but ran against the discarded tentative fix. No commit was made.