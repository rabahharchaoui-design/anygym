STATUS: HANDLED by Claude Dec 30 10:42 PM: NEEDS FIXES, not merged: conflicts with the Dec 30 run words fix (c4429fc3), which kept 'Location is off for AnyGym' without 'time on hold' on purpose; the new wording is a call for the owner.
# Codex backup build of PLAN item OBdeniedhold
Branch: codex-build-OBdeniedhold-1226-1626 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-OBdeniedhold-1226-1626
Changes:  3 files changed, 87 insertions(+), 1 deletion(-)
Vitest (whole suite in Codex's copy): Test Files  688 passed | 1 skipped (689);Tests  7244 passed | 94 expected fail | 2 skipped (7340);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 9057 tests: 27 failed, 1205 skipped, 7825 passed (1.4h) (84 min) Rerun of the 27 failed: 20 passed on a second try (flaky), 7 fail again Of the 7: 7 fail the same way before this change (codex-build-OBdeniedhold-1226-1626^ at cf7d6659), 0 are NEW RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
Fixed the run status line so it says **“Location is off for AnyGym · time on hold”** when location is denied and the wait becomes a gap.

The proof test reproduced the audit: it expected the hold message but received “Location is off for AnyGym.” The fix is in [liveNote.ts](/Users/rabah/projects/anygym-codex-build/src/lib/run/liveNote.ts:15). Coverage was added in [liveNote-denied-hold.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/run/__tests__/liveNote-denied-hold.test.ts) and [run-denied-hold.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/run-denied-hold.spec.ts).

Validation passed: the iPhone 15 test, build, bundle budget, and full Vitest suite with four workers (7,244 passed). The first unrestricted Vitest run had ten unrelated timeout failures under concurrent load; the full retry passed. No commit was made.