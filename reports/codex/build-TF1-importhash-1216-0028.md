STATUS: HANDLED by Claude Dec 16: NOT MERGED, see reports/codex/review-batch-1216.md (already fixed on s4-run by 8969f843; the budget change bug is rebuilt in job TF1-carryover).
# Codex backup build of PLAN item TF1-importhash
Branch: codex-build-TF1-importhash-1216-0028 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-importhash-1216-0028
Changes:  6 files changed, 59 insertions(+), 14 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  589 passed | 1 skipped (590);Tests  6486 passed | 98 expected fail | 2 skipped (6586);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8200 tests: 39 failed, 1005 skipped, 7156 passed (1.5h) (93 min) Rerun of the 39 failed: 34 passed on a second try (flaky), 5 fail again Of the 5: 4 fail the same way before this change (codex-build-TF1-importhash-1216-0028^ at 3f16c81b), 1 are NEW Of the 1 new: 1 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
The three named proof tests now pass, but **the change is not ready for handoff**: the older-note recovery has a gap, and phone testing remains unconfirmed.

- [Legacy import review test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-legacy-import-review.test.ts:33) — [note-sensitive hash recovery](/Users/rabah/projects/anygym-codex-build/src/lib/import/importOldNotes.ts:7): proof passes; incomplete when the original set note is no longer available in saved sets.
- [Legacy import review test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-legacy-import-review.test.ts:51) — [include skipped candidates in ambiguity checks](/Users/rabah/projects/anygym-codex-build/src/lib/import/importPlan.ts:285): proof passes.
- [Intermediate hash test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-intermediate-import-hash.test.ts:14) — [calculate the 06f377f3 hash](/Users/rabah/projects/anygym-codex-build/src/lib/import/anygymImportV1.ts:167): proof passes.

The app changes also update [importHistory.ts](/Users/rabah/projects/anygym-codex-build/src/db/importHistory.ts:22) to supply saved notes for hash verification. All changes remain uncommitted.

The targeted import tests passed: 73 tests across 12 files. The full Vitest rerun passed with two workers: 589 files and 6,486 tests passed, plus 98 existing expected failures and 2 skips. The initial full run had eight plan-generation timeouts under contention. `npm run build` passed.

The phone helper returned three reports without pass counts or failure details, so neither phone profile is verified. The request and result files were removed. The first bug still needs a conservative way to handle cases where its old hash cannot be reconstructed; otherwise a duplicate can still be written.