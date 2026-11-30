STATUS: HANDLED Dec 1: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. History: imported uncertain warm-up shows no Not sure (HistoryDetail.tsx:63) and imported workouts list in reverse order (db/history.ts:224). Both real, locators exist.
# Codex tests job tfa-audit-audit-screen-history-20261129 on codex-build-tfa-audit-audit-screen-history-20261129-1130-1002 ( 1 file changed, 44 insertions(+))

Added [codex-tfa-history-import.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-history-import.spec.ts) with named expected failures for both MAJOR findings:

- **Finding 1 — uncertain warm-up:** History should show “Not sure” on the uncertain set. Today the assertion fails because the element is not found.
- **Finding 2 — import order:** History should display workouts in file order across imports. Today the order assertion fails: the list starts with “Workout 5 of 5” instead of “Workout 1 of 5.”

The first phone run reproduced both failures on all seven profiles, including iPhone 15 and Android. After marking them as expected failures, the final run reported **14 passed**, meaning all 14 executions failed as expected. No unit tests were added, so there were none to run with Vitest. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-history-import.spec.ts
  14 passed (1.5m)

Failures (first lines of each):
