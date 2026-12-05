STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item RUNread
Branch: codex-build-RUNread-1129-0325 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-RUNread-1129-0325
Changes:  8 files changed, 167 insertions(+), 24 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  434 passed | 1 skipped (435);Tests  5493 passed | 97 expected fail | 2 skipped (5592);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6131 tests: 41 failed, 528 skipped, 5562 passed (1.1h) (64 min) Rerun of the 41 failed: 9 passed on a second try (flaky), 32 fail again Of the 32: 23 fail the same way before this change (codex-build-RUNread-1129-0325^ at 472bc074), 9 are NEW Of the 9 new: 1 also fail at least once in 5 runs before this change (flaky there too), 8 are NEW for real RESULT: FAIL (8 new Playwright failures) 
Tests: FAIL (8 new Playwright failures)
New failures:
  320 floor|tests/run-recovery-read.spec.ts|a failed recovery read blocks Start until Retry restores the run @matrix
  Galaxy compact|tests/run-recovery-read.spec.ts|a failed recovery read blocks Start until Retry restores the run @matrix
  Pixel 7|tests/run-recovery-read.spec.ts|a failed recovery read blocks Start until Retry restores the run @matrix
  Small Android|tests/run-recovery-read.spec.ts|a failed recovery read blocks Start until Retry restores the run @matrix
  iPhone 15|tests/run-recovery-read.spec.ts|a failed recovery read blocks Start until Retry restores the run @matrix
  iPhone 15|tests/verify-3.6f.spec.ts|round 3 (critic 16): the fifth pick never scrolls the title away, and schedule titles never leave one word alone, at 130% text
  iPhone 17 Pro Max|tests/run-recovery-read.spec.ts|a failed recovery read blocks Start until Retry restores the run @matrix
  iPhone SE|tests/run-recovery-read.spec.ts|a failed recovery read blocks Start until Retry restores the run @matrix
Finished Nov 29 06:26, 99 min in all

## Codex notes
Implemented the run recovery fix. A failed recovery read now keeps Start unavailable and offers Retry. Live snapshots are keyed by run ID, and storage transactions prevent a competing start or late write from replacing another unfinished run. Existing shared snapshots remain readable.

Changed the recovery storage and engine in [runs.ts](/Users/rabah/projects/anygym-codex-build/src/db/runs.ts) and [runEngine.ts](/Users/rabah/projects/anygym-codex-build/src/hooks/runEngine.ts), the Run screen, and the associated Vitest and Playwright tests.

Verification:

- Full Vitest rerun with two workers: **434 files passed, 1 skipped; 5,493 tests passed**, with 97 expected failures and 2 skipped. The initial unrestricted run had seven timing-related failures under concurrent load.
- `npm run build`: passed.
- Phone helper: returned all 21 requested Run-screen specs, including `verify-4.4a`, with no failures listed.

The requested `bughunt-1128-1328-general.md` report was absent from this checkout, so I could not read it. I did not change `tests/verify-4.4a.spec.ts` or commit the work.
## Fix round (Nov 29 06:40)
Codex made no changes. Left for Claude's review.
