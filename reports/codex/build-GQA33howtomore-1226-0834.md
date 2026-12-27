STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item GQA33howtomore
Branch: codex-build-GQA33howtomore-1226-0834 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA33howtomore-1226-0834
Changes:  1 file changed, 29 insertions(+)
Vitest (whole suite in Codex's copy): Test Files  687 passed | 1 skipped (688);Tests  7240 passed | 94 expected fail | 2 skipped (7336);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 9057 tests: 20 failed, 1205 skipped, 7832 passed (1.3h) (77 min) Rerun of the 20 failed: 10 passed on a second try (flaky), 10 fail again Of the 10: 7 fail the same way before this change (codex-build-GQA33howtomore-1226-0834^ at d5b42f73), 3 are NEW Of the 3 new: 1 also fail at least once in 5 runs before this change (flaky there too), 2 are NEW for real RESULT: FAIL (2 new Playwright failures) 
Tests: FAIL (2 new Playwright failures)
New failures:
  iPhone 15|tests/navigation-m19b.spec.ts|M19b You's pages go back to "You": the word shows, the name says it @matrix
  iPhone 17 Pro Max|tests/icons-3.6i.spec.ts|3D icons offline › after one online visit Quick workout shows its rows with no network and a row opens
Finished Dec 27 05:07, 88 min in all

## Codex notes
Issue #33 no longer reproduces on this checkout. The exercise ID was already passed through [ExerciseView.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/workout/ExerciseView.tsx:239), [HowToSlot.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/workout/HowToSlot.tsx:88), and [HowTo.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/workout/HowTo.tsx:78) in existing commit `a3b0c9a4`. I made no application-code changes.

I added [codex-gqa33-howto-more.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-gqa33-howto-more.spec.ts:1). It passed on iPhone 15, checking More, the exercise’s history route, Back to workout, the name entry point, and console errors.

Validation:

- `npm run build` passed.
- The full Vitest suite passed with two workers: 7,240 passed. The initial concurrent run had timeouts and a draft-storage assertion failure; all passed on retry.
- The requested phone run had 88 passes and one existing scroll-check failure on Pixel 7. A focused rerun failed on Galaxy compact; a second focused rerun, after the unit workload finished, passed on all seven profiles.

GitHub was unreachable, so `gh issue view 33` could not retrieve the issue. The new test remains uncommitted, as requested.
## Fix round (Dec 27 07:22)
Codex made no changes. Left for Claude's review.
