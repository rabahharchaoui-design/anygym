STATUS: HANDLED Dec 1: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. fixed plan: finishing Day 5 first wraps the week (carry.ts fresh() has no pendingDayIndices, plans.ts:372-377). Real, deterministic.
# Codex tests job tfa-audit-audit-theme-plans-and-schedule-20261129 on codex-build-tfa-audit-audit-theme-plans-and-schedule-20261129-1130-1217 ( 1 file changed, 33 insertions(+))

Added [codex-tfa-fixed-plan-pass.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-fixed-plan-pass.test.ts:17) for the report’s only MAJOR finding.

- **Finding 1:** Completing Day 5 first should leave Days 1–4 in week 1. The test also checks that the plan advances only after those days are completed. Before marking it as an expected failure, the assertion showed `weekIndex: 1` instead of `0` and `doneDays: []` instead of `[4]`.
- **Finding 2:** No test written; the report classifies it as MINOR.

`npx vitest run` passed with **1 expected failure**. No phone test was added or run. No files were committed.
## Checks

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  12:18:40
   Duration  203ms (transform 43%, import 31%, tests 25%, worker 1%)

