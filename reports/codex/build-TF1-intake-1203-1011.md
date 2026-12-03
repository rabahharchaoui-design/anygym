STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-intake
Branch: codex-build-TF1-intake-1203-1011 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-intake-1203-1011
Changes:  10 files changed, 77 insertions(+), 11 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  476 passed | 1 skipped (477);Tests  5696 passed | 123 expected fail | 2 skipped (5821);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6683 tests: 143 failed, 669 skipped, 5871 passed (1.3h) (77 min) Rerun of the 143 failed: 44 passed on a second try (flaky), 99 fail again Of the 99: 93 fail the same way before this change (codex-build-TF1-intake-1203-1011^ at 7002096d), 6 are NEW Of the 6 new: 3 also fail at least once in 5 runs before this change (flaky there too), 3 are NEW for real RESULT: FAIL (3 new Playwright failures) 
Tests: FAIL (3 new Playwright failures)
New failures:
  Small Android|tests/review-3.5i.spec.ts|grid is the default: 9 moving tiles, tap wrong and clear, hold for Fix, Approve saves the screen and brings the next 9 @matrix
  iPhone 15|tests/journal-editors-2.0e.spec.ts|(9) a fast double tap on ✓ logs exactly one set, offline after a reload @matrix
  iPhone SE|tests/verify-1.10.spec.ts|flow: six week all days of week 1 -> Week 2 of 6
Finished Dec 03 13:27, 131 min in all

## Codex notes
The three intake and History fixes are in the workspace, and their isolated phone proofs pass. **The job is incomplete and not ready to hand over:** the dev-preview bug remains open, and the wider phone suite has failures.

- **Skip the rest** — [unit proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-tfa-intake-skip.test.ts) and [phone proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-intake.spec.ts); fixed in [funnel.ts:320](/Users/rabah/projects/anygym-codex-build/src/lib/intake/funnel.ts:320). Proofs pass.
- **Schedule redo** — [phone proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-redo-schedule.spec.ts); fixed in [IntakeScreen.tsx:116](/Users/rabah/projects/anygym-codex-build/src/screens/intake/IntakeScreen.tsx:116). Proof passes. Reloading an unfinished Schedule shortcut now restarts it from saved answers.
- **Imported History** — [phone proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-history-import.spec.ts); fixed in [HistoryDetail.tsx:63](/Users/rabah/projects/anygym-codex-build/src/screens/history/HistoryDetail.tsx:63) and [historyFeed.ts:11](/Users/rabah/projects/anygym-codex-build/src/screens/history/historyFeed.ts:11). Proof passes.
- **Dev load preview** — [phone proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-load-preview.spec.ts); **not fixed**, and the proof remains an expected failure. The shared controls write through the production database directly; I did not introduce a persistent fake gym or alter the real-gym save path.

The existing intake test in [intake-round3-3.3.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/intake-round3-3.3.test.ts) was updated for the new skip behavior, and [historyFeed-4.6.test.ts](/Users/rabah/projects/anygym-codex-build/src/screens/history/__tests__/historyFeed-4.6.test.ts) gained an ordering check.

`npx vitest run` passed with 5,696 passed, 123 expected failures and two skipped; `npm run build` passed. The isolated phone proofs passed all 24 runs. Wider phone batches reported 5 failures and then 47 failures, including run-summary, sheet-animation, report-sheet and older intake-walk tests. The helper processed only part of the requested screen-spec list, so coverage remains incomplete.

No commit or merge was made.
## Fix round (Dec 03 15:24)
Codex made no changes. Left for Claude's review.
