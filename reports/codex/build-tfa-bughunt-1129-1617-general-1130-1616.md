STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: keep tests/codex-tfa-dumbbell-unit.spec.ts (a pound range restored as kilograms, GymEquipment.tsx:33,51); drop src/db/__tests__/codex-tfa-run-backup.test.ts (restore design), tests/codex-tfa-offline-demo.spec.ts (same as #29) and tests/codex-tfa-run-activation.spec.ts (same as #50).
# Codex tests job tfa-bughunt-1129-1617-general on codex-build-tfa-bughunt-1129-1617-general-1130-1616 ( 4 files changed, 94 insertions(+))

Wrote four expected-failure test files. The unit test and all 28 phone-profile cases passed with their expected-failure markers in place. A diagnostic run without the markers confirmed the failures below.

| Finding | Result |
|---|---|
| **1. Finish omits a submitted set** | No new test: covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts) and [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts). |
| **2. Run recovery read** | Skipped as requested; already has a tests-first job. |
| **3. Unfinished run omitted on restore** | [codex-tfa-run-backup.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-run-backup.test.ts): “the unfinished run route survives restore: expected undefined to match object.” |
| **4. Lower-revision draft discarded** | No new test: covered by [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts). |
| **5. Backup omits retained correction** | No new test: covered by [codex-tf-backup-retained-edit.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-backup-retained-edit.test.ts); also assigned to SV4. |
| **6. Rapid checks acknowledge an unwritten set** | No new test: covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts). |
| **7. Assistive activation cannot end or unlock** | [codex-tfa-run-activation.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-run-activation.spec.ts): both synthetic activations fail because a confirmation’s Cancel button is not found. This models an assistive click; it is not a physical VoiceOver test. |
| **8. Cable stations share a setting** | Skipped as requested; already has a tests-first job. |
| **9. Dumbbell range changes meaning after unit change** | [codex-tfa-dumbbell-unit.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-dumbbell-unit.spec.ts): “the old 5–50 lb values are not stored as kg” fails because `{ min: 5, max: 50, step: 5 }` was saved for the kg gym. |
| **10. Stack add-on plateau** | Skipped as requested; already has a tests-first job. |
| **11. Unseen demo unavailable offline** | [codex-tfa-offline-demo.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-offline-demo.spec.ts): “the unseen demo frame is available offline” fails because the image is not found. |
| **12. Location watch during setup** | Skipped as requested; RUNgeo is being built. |

The diagnostic phone run failed at those intended assertions across the iPhone and Android profiles. Runner request and result files were deleted. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-dumbbell-unit.spec.ts tests/codex-tfa-offline-demo.spec.ts tests/codex-tfa-run-activation.spec.ts
  28 passed (2.1m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  16:23:39
   Duration  210ms (transform 46%, import 43%, tests 10%, worker 1%)

