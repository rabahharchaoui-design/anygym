STATUS: HANDLED by Claude Dec 30 10:42 PM: SUPERSEDED, not merged: tests only; History shows no gym or city, so the test guards little. The finishEarned city issue it notes is on the open list.
# Codex backup build of PLAN item OBcityhistory
Branch: codex-build-OBcityhistory-1226-0609 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-OBcityhistory-1226-0609
Changes:  1 file changed, 26 insertions(+)
Vitest (whole suite in Codex's copy): Test Files  687 passed | 1 skipped (688);Tests  7240 passed | 94 expected fail | 2 skipped (7336);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 9057 tests: 17 failed, 1203 skipped, 7837 passed (1.2h) (74 min) Rerun of the 17 failed: 10 passed on a second try (flaky), 7 fail again Of the 7: 7 fail the same way before this change (codex-build-OBcityhistory-1226-0609^ at 94d0aca2), 0 are NEW RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
The reported History issue no longer reproduces: History and workout detail currently show neither the gym name nor its city. I added [the phone regression test](/Users/rabah/projects/anygym-codex-build/tests/codex-city-history.spec.ts:4), which seeds two finished workouts, changes their gym’s city, and checks both rows and details. It passed before any fix, so no app code was changed.

A separate issue remains: [finishEarned.ts](/Users/rabah/projects/anygym-codex-build/src/db/finishEarned.ts:51) derives historical city facts from the current gym record. Sessions store the gym ID, but no city snapshot. Correcting that fully would require saving the city in the protected Finish transaction, so I left it unchanged.

Verification:

- Phone regression: **3 passed**.
- Build: **passed**.
- Full Vitest retry with two workers: **687 files passed, 1 skipped**; 7,240 tests passed. The initial run had 12 timing-related failures during concurrent suite work; all affected files passed on retry.

The test file is the only change. Nothing was committed or pushed.