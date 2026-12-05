STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: dumbbell-unit spec copy plus removed-draft duplicate.
# Codex tests job tfa-bughunt-1129-0230-general on codex-build-tfa-bughunt-1129-0230-general-1130-1557 ( 2 files changed, 53 insertions(+))

Added two tests, both marked as expected failures:

- [codex-tfa-removed-draft.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-removed-draft.test.ts) covers finding **8**. With the expected-failure marker temporarily removed, it failed because the durable draft value was the resurrected `curl@0` row instead of `null`. The final Vitest run reported **1 expected failure**.
- [codex-tfa-dumbbell-unit.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-dumbbell-unit.spec.ts) covers finding **10**. Unmarked, it failed on all seven phone profiles at `expect(saved.dumbbellRange).not.toEqual(...)`: the kg gym retained `{ min: 5, max: 50, step: 5 }`. With `test.fail` restored, the phone helper reported **7 passed**.

No new test was written for the other findings:

| Finding | Reason |
|---|---|
| **1** Finish omits a submitted set | Already covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts) and the cross-tab submission evidence test. |
| **2** Run recovery read | Explicitly excluded; it has a tests-first job. |
| **3** Retry displays a different weight | The 135 lb Olympic / 125 lb women’s-bar scenario is already covered by [codex-2.0l.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-2.0l.test.ts). |
| **4** Lower-revision draft discarded | Already covered by [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts). |
| **5** Rapid checks share an acknowledgment | Already covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts). |
| **6** Discard and Undo lose a submission | Explicitly excluded as SV3; both boundaries are covered by [codex-tf-saving-sv3.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-saving-sv3.test.ts). |
| **7** Backup omits a correction | Already covered by [codex-tf-backup-retained-edit.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-backup-retained-edit.test.ts). |
| **9** Cable stations share settings | Explicitly excluded; it has a tests-first job. |
| **11** Stack add-on plateau | Explicitly excluded; it has a tests-first job. |
| **12** Run setup location watch | Explicitly excluded as RUNgeo. |

The existing or excluded tests were not rerun in this job, so I have not reported new failure messages for them. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-dumbbell-unit.spec.ts
  7 passed (48.0s)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  16:04:12
   Duration  124ms (import 50%, tests 23%, transform 23%, worker 3%)

