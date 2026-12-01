STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: dumbbell-unit spec copy plus removed-draft duplicate.
# Codex tests job tfa-bughunt-1129-1241-weights on codex-build-tfa-bughunt-1129-1241-weights-1130-1607 ( 2 files changed, 48 insertions(+))

Added two expected-failure tests:

- [codex-tfa-removed-draft.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-removed-draft.test.ts) covers finding **3**. The unmarked test failed because the durable merge returned the removed `curl@0` draft, including its 50 lb load, instead of an empty store. With `it.fails`, Vitest reports one expected failure.
- [codex-tfa-dumbbell-unit.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-dumbbell-unit.spec.ts) covers finding **6**. On all seven phone profiles, the unmarked test failed with `Expected: null; Received: {"max": 50, "min": 5, "step": 5}` after the gym changed to kg. With `test.fail`, the phone runner reports all seven as expected failures.

No new tests were written for the other findings:

- **1:** Already covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts).
- **2:** Already covered by [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts).
- **4:** Already covered by [codex-tf-backup-retained-edit.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-backup-retained-edit.test.ts).
- **5:** Cable stations were explicitly excluded.

TypeScript checking passed. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-dumbbell-unit.spec.ts
  7 passed (1.1m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  16:12:25
   Duration  119ms (import 62%, transform 25%, tests 9%, worker 4%)

