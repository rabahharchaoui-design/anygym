STATUS: HANDLED by Claude Dec 22: tests-only backlog from the old audit jobs; not merged (generators are off; its findings are covered by the TF1 batches or parked).
# Codex tests job tfa-audit-audit-commits-20261215-8-222388 on codex-build-tfa-audit-audit-commits-20261215-8-222388-1216-0007 ( 1 file changed, 27 insertions(+))

Added [codex-tfa-full-gym-equipment.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-full-gym-equipment.test.ts) for **finding 1**, the report’s only MAJOR finding. It tests both the saved Full gym and the equipment offered in intake.

Before marking them as expected failures, both tests failed with `expected [ 'hack_squat', …(6) ] to deeply equal []`. The missing items were hack squat, ab crunch machine, preacher curl bench, T-bar row, rear delt fly machine, standing calf raise, and chest-supported row.

After marking them with `it.fails`, `npx vitest run` reported **2 expected failures**. An existing test documents the current 29-of-36 behavior and will need updating when the finding is fixed. No phone tests were added, and no commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  00:09:07
   Duration  653ms (transform 61%, import 32%, tests 6%, worker 1%)

