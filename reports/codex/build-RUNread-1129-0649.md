STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item RUNread
Branch: codex-build-RUNread-1129-0649 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-RUNread-1129-0649
Changes:  16 files changed, 178 insertions(+), 30 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  434 passed | 1 skipped (435);Tests  5495 passed | 97 expected fail | 2 skipped (5594);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6197 tests: 112 failed, 557 skipped, 5528 passed (1.0h) (63 min) Rerun of the 112 failed: 10 passed on a second try (flaky), 102 fail again Of the 102: 99 fail the same way before this change (codex-build-RUNread-1129-0649^ at 81b63281), 3 are NEW Of the 3 new: 2 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  Small Android|tests/verify-3.8.spec.ts|verify 3.8 › 7 effort chip: once after the last set, on the list row, persists after reload, skipping still finishes @matrix
Finished Nov 29 10:14, 102 min in all

## Codex notes
Fixed run recovery so a failed read keeps Start unavailable and offers Retry. Recovery now uses snapshots keyed by run ID, and transactional checks prevent a competing run from replacing or finishing over an active run. Existing shared snapshots remain readable.

Changed the run storage, engine, and start screen, along with their Vitest coverage and a new phone spec. Existing engine tests were updated to complete recovery before starting a run.

Validation:

- Full Vitest rerun: **434 files passed**, 1 skipped; 5,495 tests passed.
- `npm run build`: passed.
- Phone-test helper: no failures listed for the requested Run-screen specs, including `verify-4.4a.spec.ts` and the new recovery spec.
- The first full Vitest run had six timeout failures; all passed on the two-worker rerun.

Nothing remains unfinished. No commit was made.
## Fix round (Nov 29 12:09)
Codex made no changes. Left for Claude's review.
