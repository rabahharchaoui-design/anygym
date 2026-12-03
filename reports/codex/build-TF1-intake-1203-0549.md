STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-intake
Branch: codex-build-TF1-intake-1203-0549 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-intake-1203-0549
Changes:  15 files changed, 144 insertions(+), 33 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  476 passed | 1 skipped (477);Tests  5695 passed | 123 expected fail | 2 skipped (5820);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6686 tests: 116 failed, 669 skipped, 5901 passed (1.1h) (68 min) Rerun of the 116 failed: 20 passed on a second try (flaky), 96 fail again Of the 96: 94 fail the same way before this change (codex-build-TF1-intake-1203-0549^ at 7002096d), 2 are NEW Of the 2 new: 1 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  Small Android|tests/review-3.5i.spec.ts|grid is the default: 9 moving tiles, tap wrong and clear, hold for Fix, Approve saves the screen and brings the next 9 @matrix
Finished Dec 03 09:46, 97 min in all

## Codex notes
Implemented the four fixes and left the changes uncommitted. **The work is not ready for handoff:** the wider phone suite did not finish cleanly.

- [Intake skip proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-tfa-intake-skip.test.ts) and [phone proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-intake.spec.ts): preserve the current selection in [funnel.ts](/Users/rabah/projects/anygym-codex-build/src/lib/intake/funnel.ts:317). Both passed.
- [Schedule redo proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-redo-schedule.spec.ts): distinguish a Schedule draft from an older full redo in [IntakeScreen.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/intake/IntakeScreen.tsx:116). Passed.
- [History import proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-history-import.spec.ts): show uncertainty in [HistoryDetail.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/history/HistoryDetail.tsx:63) and sort imports by file order in [historyFeed.ts](/Users/rabah/projects/anygym-codex-build/src/screens/history/historyFeed.ts:11). Passed.
- [Load preview proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-load-preview.spec.ts): keep preview answers in memory in [LoadsDevScreen.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/dev/LoadsDevScreen.tsx:24), using a save context whose default retains the real-gym save path. Passed; the existing reload expectation was updated.

The build passed. The full single-worker Vitest run passed: **476 files, 5,695 tests**, with 123 existing expected failures and 2 skips. The focused phone proofs and updated load regression passed.

The wider phone batches stopped at the helper’s 20-minute limit and reported failures in other flows, including workout, Quick, import and motion tests; follow-up output also contained server connection errors from a stopped batch. Those failures and the specs the helper did not reach remain unresolved, so the required clean full phone suite has not been established.
## Fix round (Dec 03 10:11)
Codex made no changes. Left for Claude's review.
