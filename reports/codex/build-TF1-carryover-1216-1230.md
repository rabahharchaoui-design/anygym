STATUS: HANDLED Dec 22 (Grok review Dec 21, confirmed by Claude): needs fixes, not merged; redone as job 65-TF1-carryover2.
# Codex backup build of PLAN item TF1-carryover
Branch: codex-build-TF1-carryover-1216-1230 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-carryover-1216-1230
Changes:  19 files changed, 212 insertions(+), 32 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  595 passed | 1 skipped (596);Tests  6568 passed | 98 expected fail | 2 skipped (6668);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8265 tests: 24 failed, 1008 skipped, 7233 passed (1.2h) (72 min) Rerun of the 24 failed: 15 passed on a second try (flaky), 9 fail again Of the 9: 9 fail the same way before this change (codex-build-TF1-carryover-1216-1230^ at 08f82510), 0 are NEW RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
Built four TF1 carry-over fixes. **Stale edit remains unfinished** because its fix changes set-saving acknowledgement, which the job explicitly excludes.

- **Builder budget:** [proof test](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-builder-budget-change.spec.ts); [BuilderDeck.tsx:27](/Users/rabah/projects/anygym-codex-build/src/screens/quick/builder/BuilderDeck.tsx:27) blocks Start and Search until the selection fits. Phone proof passed.
- **Stale edit:** no test or app change; [useSetEdits.ts](/Users/rabah/projects/anygym-codex-build/src/screens/workout/useSetEdits.ts) is within the excluded set-saving acknowledgement code.
- **Intake units:** [unit proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/intake-units-tf1.test.ts) and [phone proof](/Users/rabah/projects/anygym-codex-build/tests/intake-units-tf1.spec.ts); [AboutSteps.tsx:81](/Users/rabah/projects/anygym-codex-build/src/screens/intake/AboutSteps.tsx:81) preserves the entered measurement through unit changes, with conversion in [body.ts:24](/Users/rabah/projects/anygym-codex-build/src/lib/load/body.ts:24) and widened bounds in [sanitize.ts:18](/Users/rabah/projects/anygym-codex-build/src/lib/intake/sanitize.ts:18). Both proofs passed.
- **Week dismiss:** [phone proof](/Users/rabah/projects/anygym-codex-build/tests/tf1-week-dismiss.spec.ts); [schedule.ts:89](/Users/rabah/projects/anygym-codex-build/src/db/schedule.ts:89) remembers the week, and [WeekScheduleSheet.tsx:32](/Users/rabah/projects/anygym-codex-build/src/screens/today/WeekScheduleSheet.tsx:32) closes even if the write fails. Unit and phone proofs passed.
- **Swap reason:** [unit proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/swap-3.4.test.ts) and [phone proof](/Users/rabah/projects/anygym-codex-build/tests/swap-3.4.spec.ts); [swap.ts:180](/Users/rabah/projects/anygym-codex-build/src/lib/swap.ts:180) names equipment the gym has. Both proofs passed.

The changes also include the related schedule hook, profile type, load export, and regression tests. The unrelated `ImportReview.tsx` change was excluded.

`npm run build` passed. The full Vitest rerun passed: **595 files, 6,568 tests**, plus 98 existing expected failures and two skips. Four isolated phone batches passed **577 tests**, with 33 skips. The original larger phone batch stopped at its time limit; although the selected screen specs were rerun successfully, exhaustive coverage of every spec touching those screens has not been established. The initial builder baseline phone output was incomplete, so its pre-fix failure was not independently confirmed.

No commit was made. Because stale edit and exhaustive phone coverage remain unfinished, this is not a complete handoff.