STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: device-matrix test asserts the default run must not filter to @matrix, but playwright.config.ts does that on purpose (PW_FULL_MATRIX); plus two removed-draft/draft-conflict tests that SV2fix2 changes.
# Codex tests job tfa-bughunt-1128-1312-tests on codex-build-tfa-bughunt-1128-1312-tests-1130-1535 ( 3 files changed, 48 insertions(+))

Added three expected-failure unit tests. Vitest reports **3 expected failures**, and I temporarily ran each without `it.fails` to read its assertion failure. No phone tests were added or run.

| Finding | Result |
|---|---|
| 1 — Finish omits a checked set | No new test: SV1 is excluded and covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts). |
| 2 — Run recovery read failure | No new test: explicitly excluded and covered by [codex-tf-run-read.test.ts](/Users/rabah/projects/anygym-codex-build2/src/hooks/__tests__/codex-tf-run-read.test.ts). |
| 3 — Retry saves a different weight | No new test: covered by [codex-2.0l.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-2.0l.test.ts). |
| 4 — Rapid checks acknowledge one write twice | No new test: covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts). |
| 5 — Recovery discards a lower-revision conflict | [codex-tfa-draft-conflicts.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-draft-conflicts.test.ts) fails with `expected [] to deeply equal` the preserved 60 lb, 12-rep draft. |
| 6 — Discard and Undo lose a failed submission | No new test: SV3 is excluded and covered by [codex-tf-saving-sv3.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-saving-sv3.test.ts). |
| 7 — Removed draft reappears | [codex-tfa-removed-draft.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-removed-draft.test.ts) fails with `expected { id: 'old', … } to be undefined`. |
| 8 — Backup omits a retained correction | No new test: SV4 is excluded and covered by [codex-tf-backup-retained-edit.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-backup-retained-edit.test.ts). |
| 9 — Process-kill run recovery blind spot | No new test: the requested process-kill and persistent-profile scenario cannot be reproduced through the prescribed phone-test runner, and starting a browser directly is prohibited. The separate recovery-read case is excluded. |
| 10 — Default device coverage | [codex-tfa-device-matrix.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-device-matrix.test.ts) fails because the Pixel 7, Galaxy compact, Small Android and 320-floor projects are restricted to tagged tests. This checks the default configuration; it does not compare discovered test IDs or audit skips. |
| 11 — Monkey testing omits Run and touch swipes | No new test: source inspection confirms the reported omissions, but I did not reproduce a seeded touch-driven Run case with the available runner. |
| 12 — Migration fixture repeats current schema | No new test: independent frozen-schema coverage exists in [codex-migration-frozen-v4.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-migration-frozen-v4.test.ts) and [codex-migration-frozen-v11.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-migration-frozen-v11.spec.ts). |

Findings 9 and 11 remain without the requested new regression tests. No files were committed.
## Checks

 Test Files  3 passed (3)
      Tests  3 expected fail (3)
   Start at  15:37:10
   Duration  201ms (tests 65%, transform 23%, import 10%, worker 2%)

