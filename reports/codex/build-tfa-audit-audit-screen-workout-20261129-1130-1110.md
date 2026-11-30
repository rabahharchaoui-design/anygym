STATUS: HANDLED Dec 1: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. useAfterSet: a late save of an earlier exercise replaces the later exercise's rest timer and chip. Real, deterministic, reason comments present.
# Codex tests job tfa-audit-audit-screen-workout-20261129 on codex-build-tfa-audit-audit-screen-workout-20261129-1130-1110 ( 1 file changed, 51 insertions(+))

Added [codex-tfa-delayed-set-ui.test.ts](/Users/rabah/projects/anygym-codex-build2/src/screens/workout/__tests__/codex-tfa-delayed-set-ui.test.ts) for the report’s one MAJOR finding, **#1: a delayed save can overwrite the current exercise’s rest and completion UI**.

The two tests simulate the save callbacks arriving out of order. With the expected-failure markers temporarily removed, they failed for the reported reasons:

- B’s 60-second rest was replaced by A’s **120-second** rest.
- A’s late callback showed **“Nice. Next: Bench”** over B.

Both tests are marked `it.fails` with the report and finding number. The final Vitest run reported **2 expected failures**, and `npx tsc --noEmit` passed. These are callback-boundary unit tests; they do not exercise an actual delayed database write or phone navigation. No Playwright test was added, and nothing was committed.
## Checks

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  11:12:13
   Duration  116ms (transform 48%, import 40%, tests 10%, worker 3%)

