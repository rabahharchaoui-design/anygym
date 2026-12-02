STATUS: HANDLED Dec 2: reviewed by Claude, REJECTED: Same bug as the merged -975520 (active run scan), 37 line copy.
# Codex tests job tfa-audit-audit-theme-speed-and-memory-20261-287897 on codex-build-tfa-audit-audit-theme-speed-and-memory-20261-287897-1130-2220 ( 1 file changed, 37 insertions(+))

Added [codex-tfa-active-run-scan.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-active-run-scan.test.ts) for the report’s sole major finding: active-run detection scans finished routes after repeated saves.

Before marking it `it.fails`, the test failed with:

> finished GPS points read by active-run checks: expected 200000 to be +0

The final Vitest run passed with **1 expected failure**. The test counts points examined through the current Dexie filter; it does not measure iPhone timing or memory. The existing run-recovery tests cover read failures, rather than this scan.

No Playwright test was added or phone test run. No changes were committed.
## Checks

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  22:23:01
   Duration  216ms (tests 81%, import 12%, transform 6%, worker 1%)

