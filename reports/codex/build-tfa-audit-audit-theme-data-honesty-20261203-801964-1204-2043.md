STATUS: HANDLED Dec 6: reviewed and typechecked by Claude, APPROVED and merged into s4-run (tests only). it.fails with reason comment fails on s4-run at "length 2 but got 1" (import hash collides for two reviewed sessions with identical sets); generic names, tsc 0, merge clean.
# Codex tests job tfa-audit-audit-theme-data-honesty-20261203-801964 on codex-build-tfa-audit-audit-theme-data-honesty-20261203-801964-1204-2043 ( 1 file changed, 52 insertions(+))

Finding 1 is still open. I added [codex-tfa-import-distinct-sessions.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-import-distinct-sessions.test.ts), covering two distinct reviewed row sessions with identical sets and a repeat import.

Before marking it as an expected failure, the test failed at the save assertion:

> expected [ Array(1) ] to have a length of 2 but got 1

The final Vitest run passed with **1 expected failure**. No phone test was needed for this database-level finding, and no commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  20:45:14
   Duration  666ms (transform 56%, import 38%, tests 5%, worker 1%)

