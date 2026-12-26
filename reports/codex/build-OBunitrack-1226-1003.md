STATUS: FAILED (not handed over: FAIL (Vitest failures))
# Codex backup build of PLAN item OBunitrack
Branch: codex-build-OBunitrack-1226-1003 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-OBunitrack-1226-1003
Changes:  1 file changed, 19 insertions(+)
Vitest (whole suite in Codex's copy): Test Files  1 failed | 687 passed | 1 skipped (689);Tests  1 failed | 7237 passed | 94 expected fail | 2 skipped (7334);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 9054 tests: 17 failed, 1203 skipped, 7834 passed (1.2h) (74 min) Rerun of the 17 failed: 10 passed on a second try (flaky), 7 fail again Of the 7: 7 fail the same way before this change (codex-build-OBunitrack-1226-1003^ at f314e1f7), 0 are NEW RESULT: FAIL (Vitest failures) 
Tests: FAIL (Vitest failures)

## Codex notes
The bug still reproduces. The new proof test, [codex-unit-rack.test.ts](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-unit-rack.test.ts:7), fails with:

> `expected { min: 2, max: 24, step: 2 } to be null`

I stopped without changing app code. The honest behavior would keep the entered rack in its original unit and offer no rack in the new unit until confirmed. Preserving that data safely across backup and restore requires backup validation changes, which this job explicitly excludes. The current unit switch also clears machine answers and rewrites some legacy sets, conflicting with the requested guarantee that both remain untouched.

`npm run build` passed. The full Vitest run had **6 failures, 7,232 passes**: the new proof test and five existing tests that timed out. Phone tests were not run because no screen was changed and the fix is blocked. The failing proof test remains in the workspace; nothing was committed.