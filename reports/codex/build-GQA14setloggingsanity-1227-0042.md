STATUS: FAILED (not handed over: FAIL (Vitest failures))
# Codex backup build of PLAN item GQA14setloggingsanity
Branch: codex-build-GQA14setloggingsanity-1227-0042 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA14setloggingsanity-1227-0042
Changes:  1 file changed, 13 insertions(+)
Vitest (whole suite in Codex's copy): Test Files  1 failed | 687 passed | 1 skipped (689);Tests  2 failed | 7237 passed | 94 expected fail | 2 skipped (7335);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 9054 tests: 20 failed, 1203 skipped, 7831 passed (1.3h) (77 min) Rerun of the 20 failed: 13 passed on a second try (flaky), 7 fail again Of the 7: 7 fail the same way before this change (codex-build-GQA14setloggingsanity-1227-0042^ at 89d1ab1f), 0 are NEW RESULT: FAIL (Vitest failures) 
Tests: FAIL (Vitest failures)

## Codex notes
The issue still reproduces on the assigned branch. I added the proof test at [codex-gqa14-set-logging-sanity.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-gqa14-set-logging-sanity.test.ts:1). Both cases fail with **`AssertionError: expected null not to be null`**: the logging guard accepts 130 reps and 9,999.55 lb of added weight.

I stopped before changing app code. Limiting the controls alone would leave a path for an already submitted draft to be retried through [useLogRow.ts](/Users/rabah/projects/anygym-codex-build/src/screens/workout/useLogRow.ts:73), which belongs to the set-saving and acknowledgement code you prohibited changing. A complete guarantee that an excessive value cannot be saved needs that path addressed.

The proof test is the only changed file and remains failing. I did not run the full Vitest suite, build, or phone tests after reaching that boundary. No commit was made. SPEC still needs the chosen caps recorded by its owner.