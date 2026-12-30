STATUS: HANDLED by Claude Dec 30 10:42 PM: REVIEW PASSED by a tester, merge-ready, not merged: still needed on s4-run, merges clean, proof test passes. Waits for a Grok review pass.
# Codex backup build of PLAN item OBswapeachside
Branch: codex-build-OBswapeachside-1226-0633 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-OBswapeachside-1226-0633
Changes:  4 files changed, 68 insertions(+), 6 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  14 failed | 674 passed | 1 skipped (689);Tests  17 failed | 7226 passed | 94 expected fail | 2 skipped (7339);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: STOPPED at the 3 hour ceiling ([6664/9061] done) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-OBswapeachside-1226-0633.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-OBswapeachside-1226-0633.txt.pw1)

## Codex notes
Fixed the swapped target line so “each side” follows the displayed move, including when the slot keeps its original prescription. Swapping back restores the original target.

The proof test reproduced the bug before the fix: it expected `3 sets × 8 to 12 each side` but received `3 sets × 8 to 12`.

- Fix: [swapEntry.ts](/Users/rabah/projects/anygym-codex-build/src/lib/swapEntry.ts:15) and [swap.ts](/Users/rabah/projects/anygym-codex-build/src/lib/swap.ts:285).
- Tests added: [swap-each-side.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/swap-each-side.test.ts:1) and [swap-each-side.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/swap-each-side.spec.ts:1).
- Validation: full Vitest retry passed 7,243 tests; focused tests passed 48; the final phone run passed 67 tests with 11 skipped; `npm run build` passed. The startup bundle remained at 396.7 KB.

The changes are uncommitted, as requested.