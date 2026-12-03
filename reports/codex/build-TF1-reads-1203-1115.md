STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-reads
Branch: codex-build-TF1-reads-1203-1115 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-reads-1203-1115
Changes:  4 files changed, 15 insertions(+), 8 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  475 passed | 1 skipped (476);Tests  5692 passed | 119 expected fail | 2 skipped (5813);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6673 tests: 121 failed, 669 skipped, 5883 passed (1.1h) (70 min) Rerun of the 121 failed: 21 passed on a second try (flaky), 100 fail again Of the 100: 96 fail the same way before this change (codex-build-TF1-reads-1203-1115^ at 7002096d), 4 are NEW Of the 4 new: 2 also fail at least once in 5 runs before this change (flaky there too), 2 are NEW for real RESULT: FAIL (2 new Playwright failures) 
Tests: FAIL (2 new Playwright failures)
New failures:
  Small Android|tests/plans.spec.ts|long names are fully readable: list title and exercise name wrap, the exercise view fits @matrix
  iPhone SE|tests/codex-se-demo-state.spec.ts|SE 130% text: the current plan set stays exposed with rest running
Finished Dec 03 15:14, 105 min in all

## Codex notes
Both read-error fixes are implemented, but **the change is not ready for handoff** because phone verification did not pass.

- [Active gym proof test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-active-gym-read.test.ts): [fix](/Users/rabah/projects/anygym-codex-build/src/db/useActiveGym.ts:28) clears the stale gym and permits a foreground retry; both proof cases pass.
- [Up Next proof test](/Users/rabah/projects/anygym-codex-build/src/screens/workout/__tests__/codex-tfa-up-next-read-errors.test.ts): [fix](/Users/rabah/projects/anygym-codex-build/src/screens/workout/UpNext.tsx:32) suppresses suggestions when either read fails; both proof cases pass.

Both proof files were already present. All four cases reproduced the reported failures before the fixes and are now normal passing tests. The full Vitest run passed: 5,692 passed, 119 existing expected failures, and two skipped. `npm run build` passed, including its secret and size guards.

Two phone batches reported no failures. A later batch reported nine failures involving motion, layout, set counts, offline logging, and gym Undo. A focused rerun then reported server connection failures, including for Up Next, so it did not resolve those results. Remaining phone coverage is incomplete. No commit was made.
## Fix round (Dec 03 15:31)
Codex made no changes. Left for Claude's review.
