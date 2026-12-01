STATUS: HANDLED Dec 2: reviewed by Claude, REJECTED: Same bug as merged -975520 with six IDB prototype spies (fragile).
# Codex tests job tfa-audit-audit-theme-speed-and-memory-20261-171290 on codex-build-tfa-audit-audit-theme-speed-and-memory-20261-171290-1201-0403 ( 1 file changed, 72 insertions(+))

Added [codex-tfa-active-run-archive.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-active-run-archive.test.ts) for **finding 1**, the report’s only MAJOR finding. It checks that repeated active-run lookups and autosaves do not read finished route payloads.

The failure was reproduced before marking the test `it.fails`:

> finished routes read during active-run checks and saves: expected 600 to be +0

With the expected-failure marker, Vitest reports one expected failure. `npx tsc --noEmit` also passes. The test measures database payload reads, not iPhone frame rate.

The requested report was absent from this checkout; I read the exact report from the main AnyGym checkout. No Playwright test was needed, and no commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  04:05:58
   Duration  766ms (tests 96%, import 2%, transform 1%)

