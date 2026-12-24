STATUS: HANDLED by Claude Dec 25 12:36 AM: superseded. This branch never got its review, so nothing of it was merged; its four fixes plus the stale edit it stopped on were rebuilt in Claude's lane (branch build-tf1-carryover, tester PASS, merged on s4-run). The branch can be deleted.
# Codex backup build of PLAN item TF1-carryover2
Branch: codex-build-TF1-carryover2-1222-1734 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-carryover2-1222-1734
Changes:  19 files changed, 212 insertions(+), 32 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  627 passed | 1 skipped (628);Tests  6764 passed | 97 expected fail | 2 skipped (6863);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8589 tests: 12 failed, 1059 skipped, 7518 passed (1.2h) (73 min) Rerun of the 12 failed: 6 passed on a second try (flaky), 6 fail again Of the 6: 4 fail the same way before this change (codex-build-TF1-carryover2-1222-1734^ at 9009dff4), 2 are NEW Of the 2 new: 2 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
Four fixes are implemented and verified. **Stale edit remains unfinished** because its save acknowledgement path is in the explicitly excluded set-saving code; no app code or proof test was changed for it.

- Builder budget — [proof test](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-builder-budget-change.spec.ts); [BuilderDeck.tsx:27](/Users/rabah/projects/anygym-codex-build/src/screens/quick/builder/BuilderDeck.tsx:27) blocks an over-budget start and search; phone test passed.
- Stale edit — no proof test or fix added; [useSetEdits.ts:32](/Users/rabah/projects/anygym-codex-build/src/screens/workout/useSetEdits.ts:32) enters the protected acknowledgement path. The requested message is not implemented.
- Intake units — [proof tests](/Users/rabah/projects/anygym-codex-build/tests/intake-units-tf1.spec.ts); [AboutSteps.tsx:85](/Users/rabah/projects/anygym-codex-build/src/screens/intake/AboutSteps.tsx:85) preserves entered measurements through unit changes; unit and phone tests passed.
- Week dismiss — [proof tests](/Users/rabah/projects/anygym-codex-build/tests/tf1-week-dismiss.spec.ts); [WeekScheduleSheet.tsx:32](/Users/rabah/projects/anygym-codex-build/src/screens/today/WeekScheduleSheet.tsx:32) closes even when the dismissal write fails; unit and phone tests passed.
- Swap reason — [proof tests](/Users/rabah/projects/anygym-codex-build/tests/swap-3.4.spec.ts); [swap.ts:180](/Users/rabah/projects/anygym-codex-build/src/lib/swap.ts:180) names the available equipment; unit and phone tests passed.

The changes also include schedule persistence, intake conversion helpers and bounds, and their tests. The newer schedule retry behavior was retained; `ImportReview.tsx` was untouched.

`npx vitest run` passed 6,764 tests, with 97 expected failures and two skips. `npm run build` passed. The requested phone specs returned **594 passed, 74 skipped, no failures**. No commit was made.