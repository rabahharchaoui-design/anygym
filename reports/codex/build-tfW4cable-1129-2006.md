STATUS: HANDLED Nov 30: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master.
# Codex tests job tfW4cable on codex-build-tfW4cable-1129-2006 ( 1 file changed, 38 insertions(+))

Wrote [codex-tf-cable-stations.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-cable-stations.test.ts), covering legacy cable-setting and saved-load retrieval, followed by separate stack steps for two stations.

The test failed at the intended assertion before being marked `it.fails`:

> `AssertionError: expected 5 to be 10 // Object.is equality`

The legacy checks before that assertion passed. With `it.fails`, `npx vitest run` reports **1 expected failure** and the suite is green.

The current API has no physical-station selection, so the test uses the existing exercise-based setting lookup and will need to use explicit station identities when that API exists. I could not reproduce station selection or verify it on phones; no Playwright test was written. No app code or existing tests were changed, and nothing was committed.
## Checks

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  20:07:25
   Duration  168ms (transform 50%, import 40%, tests 9%, worker 1%)

