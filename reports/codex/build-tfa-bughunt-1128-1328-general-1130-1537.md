STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: dumbbell-unit spec copy plus removed-draft duplicate.
# Codex tests job tfa-bughunt-1128-1328-general on codex-build-tfa-bughunt-1128-1328-general-1130-1537 ( 2 files changed, 47 insertions(+))

Added two expected-failure tests:

- [codex-tfa-removed-draft.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-removed-draft.test.ts:7) covers **finding 8**. The unmarked test failed because the durable merge restored the deleted `lift@0` draft: `expected { session: { 'lift@0': … } } to deeply equal {}`. With `it.fails`, Vitest reports one expected failure.
- [codex-tfa-dumbbell-unit.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-dumbbell-unit.spec.ts:7) covers **finding 10**. The unmarked test failed on all seven phone profiles because the kg gym retained `{ min: 5, max: 50, step: 5 }` from the lb range: `Expected: not {"max": 50, "min": 5, "step": 5}`. With `test.fail`, the phone helper reports seven passed expected-failure tests.

No new test was written for the other findings:

| Finding | Reason |
|---|---|
| 1 — Finish omits a checked set | Already covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts:22). |
| 2 — Failed run recovery read | Explicitly excluded; covered by the run-read tests-first job. |
| 3 — Retry displays a different weight | Already covered by [codex-2.0l.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-2.0l.test.ts:58). |
| 4 — Lower-revision draft discarded | Already covered by [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts:32). |
| 5 — Rapid checks acknowledge an unwritten set | Already covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts:44). |
| 6 — Discard and Undo lose a failed submission | Explicitly excluded as SV3; covered by [codex-tf-saving-sv3.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-saving-sv3.test.ts:40). |
| 7 — Backup omits a retained correction | Explicitly excluded as SV4; covered by [codex-tf-backup-retained-edit.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-backup-retained-edit.test.ts:20). |
| 9 — Cable stations share a setting | Explicitly excluded; has a tests-first job. |
| 11 — Stack add-ons trigger a false plateau | Explicitly excluded; has a tests-first job. |
| 12 — Run setup starts a location watch | Explicitly excluded while RUNgeo is being built. |

The existing tests listed above were not rerun for this job, so no new failure messages are claimed for them. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-dumbbell-unit.spec.ts
  7 passed (47.8s)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  15:41:13
   Duration  119ms (import 62%, transform 25%, tests 9%, worker 4%)

