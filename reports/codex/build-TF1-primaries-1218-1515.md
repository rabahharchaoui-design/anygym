STATUS: HANDLED Dec 22 (Grok review Dec 21, confirmed by Claude): PASSED; merged in 1ca62185, live in checkpoint 8de61530.
# Codex backup build of PLAN item TF1-primaries
Branch: codex-build-TF1-primaries-1218-1515 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-primaries-1218-1515
Changes:  3 files changed, 74 insertions(+), 3 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  613 passed | 1 skipped (614);Tests  6694 passed | 98 expected fail | 2 skipped (6794);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8483 tests: 9 failed, 1053 skipped, 7421 passed (1.2h) (72 min) Rerun of the 9 failed: 6 passed on a second try (flaky), 3 fail again Of the 3: 1 fail the same way before this change (codex-build-TF1-primaries-1218-1515^ at 050b7f3e), 2 are NEW Of the 2 new: 2 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
Fixed TF1: proving sets now use the exercise sheet’s primary muscles, mapped to known muscle IDs. Existing workout rows are read unchanged; no saved data or animation code was changed.

| Reader | Before | Now |
|---|---|---|
| Quick “Trained today” | Counted pattern targets, including all three hinge muscles | Counts sheet primaries |
| History Quick label | Named groups from pattern targets | Names groups from sheet primaries |
| Today “Worked lately” | Used sheet-primary regions directly | Unchanged; still uses sheet primaries |
| Schedule and recovery | Counted logged pattern targets toward recovery | Counts logged sheet primaries; planned-day pattern targets remain in use for ordering and matching |
| Coach recovery line | Compared sheet-primary words directly | Unchanged; still compares sheet primaries |
| Quick and Up next recent-muscle facts | Used pattern targets as trained muscles | Uses sheet primaries |

Changed [training.ts](/Users/rabah/projects/anygym-codex-build/src/db/training.ts:35), added [Vitest proof tests](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tf1-primaries.test.ts:23), and added [phone screen tests](/Users/rabah/projects/anygym-codex-build/tests/codex-tf1-primaries.spec.ts:7). Both proof cases failed before the fix and pass as normal tests afterward.

Verification: full Vitest passed with 6,691 tests; the build passed; the phone runner reported 91 passed and 42 skipped across the requested specs. Nothing remains unfinished.

TF1 — [proof tests](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tf1-primaries.test.ts:23); fix [training.ts:35](/Users/rabah/projects/anygym-codex-build/src/db/training.ts:35); passed.