STATUS: HANDLED Dec 1: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. records check reads every past session (history.ts:312, quadratic) and History and Finish awards load every run's route points (runs.ts:54, finishEarned.ts:48). Real, counts reads (no clock).
# Codex tests job tfa-audit-audit-theme-speed-and-memory-20261130 on codex-build-tfa-audit-audit-theme-speed-and-memory-20261130-1130-1247 ( 2 files changed, 88 insertions(+))

Added three named expected-failure tests for the report’s two major findings:

- **Finding 1 — record-check scaling:** [codex-tfa-record-scaling.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-record-scaling.test.ts) seeds 500 past sessions. Its failure was: `expected 1006002 to be less than 20000` session-ID reads. This checks the amount of work deterministically; it does not measure the 100 ms budget on an iPhone.
- **Finding 2 — full route reads:** [codex-tfa-run-summaries.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-run-summaries.test.ts) tests History and workout awards separately with 200 saved routes. Both failed with `expected 200000 to be +0` route points materialized.

After marking them with `it.fails`, `npx vitest run` reported **3 expected failures across 2 files**. No phone test was added or run.
## Checks

 Test Files  2 passed (2)
      Tests  3 expected fail (3)
   Start at  12:49:16
   Duration  347ms (tests 61%, transform 20%, import 18%, worker 1%)

