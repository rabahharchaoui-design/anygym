STATUS: HANDLED by Claude Dec 31 9:35 PM: NOT MERGED. Its suite did not finish, and that run is not a fair test: three suites ran at once from 2:37 PM because the one-at-a-time lock in my suite script was being broken (fixed Dec 31). It needs a fresh suite on a quiet machine, then review, a Grok pass and the owner's yes as a Codex build. After the beta.
# Codex backup build of PLAN item GQA26undoactive
Branch: codex-build-GQA26undoactive-1230-2256 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA26undoactive-1230-2256
Changes:  1 file changed, 66 insertions(+)
Vitest (whole suite in Codex's copy): Test Files  12 failed | 740 passed | 1 skipped (753);Tests  14 failed | 8158 passed | 96 expected fail | 2 skipped (8270);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: STOPPED at the 3 hour ceiling ([4718/10220] done) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA26undoactive-1230-2256.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA26undoactive-1230-2256.txt.pw1)

## Codex notes
Issue #26’s four reported scenarios **no longer reproduce** on this branch. I added [codex-gqa26-gym-undo.test.ts](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-gqa26-gym-undo.test.ts:1); all four tests pass. The existing fix is in [gymList.ts](/Users/rabah/projects/anygym-codex-build/src/db/gymList.ts:151), so I made no app-code change.

The focused gym tests passed: 58 tests across four files. The build passed, and the phone runner reported no failures for the two gym specs.

**The full suite is not green.** It finished with 8,157 passing tests and 15 timeouts in 12 unrelated files. A reduced-worker retry also reported failures in unrelated tests and was stopped before completion. No unrelated code was changed. The initial regression-test run also failed because my test queried an unindexed field; correcting the test query made it pass.

`gh issue view 26` could not connect to GitHub, so I relied on the issue details in your request. The new test is uncommitted; nothing was pushed or merged.