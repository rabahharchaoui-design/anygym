STATUS: HANDLED Dec 22 (Grok review Dec 21, confirmed by Claude): PASSED for record scaling; merged in 1ca62185, live in checkpoint 8de61530; its two run-read bugs stay open (Claude).
# Codex backup build of PLAN item TF1-readscale
Branch: codex-build-TF1-readscale-1216-1423 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-readscale-1216-1423
Changes:  2 files changed, 44 insertions(+), 4 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  597 passed | 1 skipped (598);Tests  6596 passed | 97 expected fail | 2 skipped (6695);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8252 tests: 27 failed, 1015 skipped, 7210 passed (1.2h) (71 min) Rerun of the 27 failed: 13 passed on a second try (flaky), 14 fail again Of the 14: 12 fail the same way before this change (codex-build-TF1-readscale-1216-1423^ at d55d5b8b), 2 are NEW Of the 2 new: 2 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
**One of the three bugs is fixed; the two run-read bugs remain open.** No schema change was made.

- Run archive list — [proof test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-run-summaries.test.ts:30): no fix; the test remains an expected failure.
- Workout awards — [proof test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-run-summaries.test.ts:40): no fix; the test remains an expected failure.
- Lift records — [proof test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-record-scaling.test.ts:9): [history.ts](/Users/rabah/projects/anygym-codex-build/src/db/history.ts:197) groups sets by session once; the scaling test and seeded comparison with the old results pass.

A persistent run-summary store would need an additive schema change and synchronization during backup Replace and Merge. Those operations write runs in transactions that do not include a summary store, and backup code is excluded from this job, so I stopped on both run bugs.

Changed files are `src/db/history.ts` and `src/db/__tests__/codex-tfa-record-scaling.test.ts`. The full Vitest run passed: 6,596 passed, 97 expected failures, and 2 skipped. `npm run build` passed. No screen files changed, so no changed-screen phone specs were submitted. Nothing was committed.