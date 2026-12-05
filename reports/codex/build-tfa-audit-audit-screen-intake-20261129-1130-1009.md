STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: keep tests/codex-tfa-intake.spec.ts test 1 ("Skip the rest preserves the selected knee restriction"); drop test 2 (waitForTimeout(500); same bug as #28's redo spec); delete src/lib/__tests__/codex-tfa-intake-skip.test.ts (same path as #13's, and its two it.fails at lines 10 and 17 have no one-line reason comment, so skip-reasons.test.ts fails).
# Codex tests job tfa-audit-audit-screen-intake-20261129 on codex-build-tfa-audit-audit-screen-intake-20261129-1130-1009 ( 2 files changed, 59 insertions(+))

Both MAJOR findings are still reproducible. I added expected-failure tests in:

- [codex-tfa-intake-skip.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-intake-skip.test.ts) — checks that Skip the rest retains Knees and passes it to the plan generator.
- [codex-tfa-intake.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-intake.spec.ts) — checks the saved knee restriction and the Schedule shortcut’s handling of a full-redo draft.

For **finding 1**, the unmarked tests failed with `Expected: ["knees"]; Received: undefined` for the saved answer and generator input.

For **finding 2**, Schedule opened `reveal` where `weekdays` was expected. The old draft also overwrote the profile: expected goal `muscle` and 3 days, received `strength` and 5 days.

The final Vitest run reported **2 expected failures**. The final phone run reported **14 passed with the expected-failure markers** across seven profiles, including iPhone 15 at 393×852 and the Android profiles. The unmarked runs confirmed the failure messages above. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-intake.spec.ts
  14 passed (1.5m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  10:18:27
   Duration  153ms (transform 71%, import 23%, tests 4%, worker 2%)

