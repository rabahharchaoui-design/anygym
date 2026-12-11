STATUS: HANDLED by Claude Dec 11: code read APPROVE (12 app lines in useSetEdits.ts) and suite PASS; NOT merged: waits for Grok review and one wording change (the notice must not say "in another tab")
# Codex backup build of PLAN item TF1-staleedit
Branch: codex-build-TF1-staleedit-1211-1334 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-staleedit-1211-1334
Changes:  3 files changed, 116 insertions(+), 2 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  549 passed | 1 skipped (550);Tests  6201 passed | 110 expected fail | 2 skipped (6313);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 7806 tests: 31 failed, 951 skipped, 6824 passed (1.3h) (80 min) Rerun of the 31 failed: 9 passed on a second try (flaky), 22 fail again Of the 22: 21 fail the same way before this change (codex-build-TF1-staleedit-1211-1334^ at a1a6605f), 1 are NEW Of the 1 new: 1 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
TF1 stale edit: [hook test](/Users/rabah/projects/anygym-codex-build/src/screens/workout/__tests__/tf1-stale-edit.test.ts) and [phone spec](/Users/rabah/projects/anygym-codex-build/tests/tf1-stale-edit.spec.ts) pass; [useSetEdits.ts:39](/Users/rabah/projects/anygym-codex-build/src/screens/workout/useSetEdits.ts:39) now reports when a saved set is gone.

The proof first failed as expected: the stale edit returned `saved`. The fix preserves the existing Undo-window conflict path. The phone spec also checks an ordinary edit after reload and Finish after the stale save.

Vitest passed 6,201 tests, and the build passed. The focused phone run passed 77 tests, with 5 skipped.

**Not ready for handoff:** a broader phone batch had five failures in two existing specs outside this edit-save path. The helper ran only the first 30 of the requested workout-related specs, so the remaining specs were not verified. No commit was made.