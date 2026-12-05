STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: dumbbell-unit spec copy (fragile .first() button) plus removed-draft duplicate.
# Codex tests job tfa-bughunt-1128-1459-weights on codex-build-tfa-bughunt-1128-1459-weights-1130-1544 ( 2 files changed, 46 insertions(+))

Added two expected-failure tests. Both were run without their markers to confirm they fail for the reported reasons, then with the markers restored.

- [codex-tfa-dumbbell-unit.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-dumbbell-unit.spec.ts:7) covers **finding 5**. After another tab changes the gym to kg, the cached pound range is saved as `{ min: 5, max: 50, step: 5 }`; the assertion expects it not to be. The final phone matrix reported **7 expected failures passing**, including iPhone and Android profiles.
- [codex-tfa-removed-draft.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-removed-draft.test.ts:6) covers **finding 6**. The merge returns a durable value containing the removed `squat@0` draft where the test expects `null`. Vitest reported **1 expected failure passing**.

No new tests were added for the other findings:

1. **Retry display and saved load:** already covered by [codex-2.0l.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-2.0l.test.ts:58).
2. **Finish omits a submitted set:** already covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts:21) and belongs to the excluded SV1 job.
3. **Lower-revision unsaved input discarded:** already covered by [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts:45).
4. **Cable stations share settings:** explicitly excluded and already covered by [codex-tf-cable-stations.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-cable-stations.test.ts).
7. **Backup omits a retained correction:** already covered by [codex-tf-backup-retained-edit.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-backup-retained-edit.test.ts) and belongs to the excluded SV4 job.
8. **Stack add-on plateau:** explicitly excluded and already covered by [codex-tf-plateau-stack.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-plateau-stack.test.ts).

The phone-test request and result files were removed. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-dumbbell-unit.spec.ts
  7 passed (55.7s)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  15:49:49
   Duration  108ms (import 49%, transform 36%, tests 10%, worker 5%)

