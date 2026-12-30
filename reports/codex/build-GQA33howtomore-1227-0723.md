STATUS: HANDLED by Claude Dec 30 10:42 PM: SUPERSEDED, not merged: tests only; how-to-ht1 already has the issue 33 test.
# Codex backup build of PLAN item GQA33howtomore
Branch: codex-build-GQA33howtomore-1227-0723 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA33howtomore-1227-0723
Changes:  1 file changed, 27 insertions(+)
Vitest (whole suite in Codex's copy): Test Files  13 failed | 674 passed | 1 skipped (688);Tests  15 failed | 7225 passed | 94 expected fail | 2 skipped (7336);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: STOPPED at the 3 hour ceiling ([6739/9061] done) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA33howtomore-1227-0723.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA33howtomore-1227-0723.txt.pw1)

## Codex notes
Issue #33 no longer reproduces on this branch. The existing fix passes the exercise ID through [ExerciseView.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/workout/ExerciseView.tsx:239), [HowToSlot.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/workout/HowToSlot.tsx:15), and [HowTo.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/workout/HowTo.tsx:78). It was already present in commit `a3b0c9a4`, so I changed no app code and have no pre-fix failure message from this checkout.

I added [codex-gqa33-howto-more.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-gqa33-howto-more.spec.ts:1) to cover the Quick workout path through More, history, Back to workout, and the exercise name.

- Phone tests for the new spec, `how-to-ht1.spec.ts`, and `history-7.1.spec.ts`: **95 passed, 33 skipped**.
- `npm run build`: passed.
- **Full Vitest verification is unfinished.** Two runs reported failures in unrelated generator and Quick workout tests under heavy load; I stopped them before completion. An isolated retry also remained slow and was stopped without a result.

`gh issue view 33` could not reach GitHub, so I used the issue details supplied in the request. Nothing was committed or pushed.