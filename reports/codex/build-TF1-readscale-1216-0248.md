STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-readscale
Branch: codex-build-TF1-readscale-1216-0248 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-readscale-1216-0248
Changes:  2 files changed, 21 insertions(+), 4 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  594 passed | 1 skipped (595);Tests  6558 passed | 97 expected fail | 2 skipped (6657);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8230 tests: 18 failed, 1008 skipped, 7204 passed (1.3h) (78 min) Rerun of the 18 failed: 9 passed on a second try (flaky), 9 fail again Of the 9: 8 fail the same way before this change (codex-build-TF1-readscale-1216-0248^ at eeb04585), 1 are NEW Of the 1 new: 0 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  Pixel 7|tests/polish-2.2d.spec.ts|speed: a ✓ paints within 100 ms, no layout shift, smooth check and sheet @matrix
Finished Dec 16 11:28, 95 min in all

## Codex notes
The lift-record scaling fix is in place, but **the TF1 batch is incomplete**: both run-summary bugs remain open.

- Run list: [codex-tfa-run-summaries.test.ts](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-run-summaries.test.ts:30) — no fix; the proof remains an expected failure.
- Workout awards: [codex-tfa-run-summaries.test.ts](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-run-summaries.test.ts:41) — no fix; the proof remains an expected failure.
- Lift records: [codex-tfa-record-scaling.test.ts](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-record-scaling.test.ts:10) — grouped historical sets once in [history.ts](/Users/rabah/projects/anygym-codex-build/src/db/history.ts:200); the proof and comparison with the former results pass.

The run rows contain their route points, so a persistent summary store would need to stay synchronized when backups are restored. Restore’s transaction currently excludes such a store; changing that backup path is outside the authorized scope. No schema change was made.

Validation: the serial full Vitest suite passed **6,558 tests**, with 97 expected failures and 2 skipped; `npm run build` passed; the requested phone check passed 3 tests. The first full Vitest run had six unrelated timeouts, all of which passed on a serial retry.

The two changed files are uncommitted. This is not ready as the requested three-bug handoff.
## Fix round (Dec 16 14:22)
Codex made no changes. Left for Claude's review.
