STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item W8plateau
Branch: codex-build-W8plateau-1129-0200 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-W8plateau-1129-0200
Changes:  4 files changed, 35 insertions(+), 5 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  434 passed | 1 skipped (435);Tests  5488 passed | 97 expected fail | 2 skipped (5587);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6124 tests: 33 failed, 528 skipped, 5563 passed (1.0h) (63 min) Rerun of the 33 failed: 8 passed on a second try (flaky), 25 fail again Of the 25: 23 fail the same way before this change (codex-build-W8plateau-1129-0200^ at 472bc074), 2 are NEW Of the 2 new: 1 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  Small Android|tests/quick-3.5a.spec.ts|Quick workout builds it for you › a dumbbell only gym: only concepts whose name is true, every card doable with a sure demo @matrix
Finished Nov 29 04:46, 90 min in all

## Codex notes
Fixed the stack add-on plateau check. The coach now compares total resistance, so a heavier add-on at the same pin does not trigger the “Hard twice at the same weight” plateau. Equal totals with different pin and add-on splits still match, and the plateau message shows the total used.

Changed [recovery.ts](/Users/rabah/projects/anygym-codex-build/src/lib/coach/recovery.ts), [compare.ts](/Users/rabah/projects/anygym-codex-build/src/lib/load/compare.ts), [index.ts](/Users/rabah/projects/anygym-codex-build/src/lib/load/index.ts), and added [the regression tests](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-stack-plateau.test.ts). The new tests failed before the fix and passed afterward.

Verification:

- Full Vitest rerun with two workers: **434 files passed**, one skipped. The initial unrestricted run had eight timeouts.
- `npm run build`: passed.
- Phone helper for `tests/gate-3.5g.spec.ts`: no failures reported.

The named audit report was absent from this checkout, so I could not verify its exact counterexample. No commit was made.
## Fix round (Nov 29 06:33)
Codex made no changes. Left for Claude's review.
