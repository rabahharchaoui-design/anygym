STATUS: HANDLED Nov 29: reviewed, MERGE AFTER ONE FIX: the two known failing tests (it.fails in src/hooks/__tests__/codex-run-kill-read.test.ts and test.fail() in tests/codex-run-kill-recovery.spec.ts) must name the PLAN item or Codex job that fixes the restore read error (job:RUNread) in a comment, so they are removed when it lands.
# Codex tests job T9killtest on codex-build-T9killtest-1129-0139 ( 2 files changed, 132 insertions(+))

Added two test files:

- [codex-run-kill-recovery.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-run-kill-recovery.spec.ts) checks that a confirmed periodic save survives a hard browser kill, restores offline in a paused state, and records a gap without counting time away. It also checks recovery after an injected storage read failure.
- [codex-run-kill-read.test.ts](/Users/rabah/projects/anygym-codex-build2/src/hooks/__tests__/codex-run-kill-read.test.ts) tests the engine’s response to a recovery read failure.

The read-failure checks are named expected failures for **audit MAJOR 9**: the engine currently treats the error as an empty recovery and enables Start without a retry path.

The phone runner reported **14 passed** across seven profiles, including the expected failures. Vitest reported **1 expected failure**, and typechecking passed. A real iPhone process-kill test remains necessary to verify iOS behavior. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-run-kill-recovery.spec.ts
  14 passed (2.9m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  01:49:43
   Duration  341ms (tests 69%, transform 25%, import 6%)

