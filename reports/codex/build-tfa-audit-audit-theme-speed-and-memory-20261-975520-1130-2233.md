STATUS: HANDLED Dec 2: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. ALREADY MERGED on s4-run (getActiveRun scan); only the STATUS flag is stale.
# Codex tests job tfa-audit-audit-theme-speed-and-memory-20261-975520 on codex-build-tfa-audit-audit-theme-speed-and-memory-20261-975520-1130-2233 ( 1 file changed, 32 insertions(+))

Added [codex-tfa-active-run-scan.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-active-run-scan.test.ts) for **finding 1**, the report’s only MAJOR finding. It checks active-run lookup after repeated saves with 200 finished one-hour routes present.

Before marking it `it.fails`, the test failed because the table filter examined **600 finished records**, where the expected count was zero. With the expected-failure marker, `npx vitest run` reports **1 expected failure**. The test instruments the current table-filter path; it does not measure phone timing or memory use.

No phone test was added, and nothing was committed.
## Checks

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  22:35:55
   Duration  2.19s (tests 97%, import 2%, transform 1%)

