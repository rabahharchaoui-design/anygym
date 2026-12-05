STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: copies of #24's tests plus the removed-draft duplicate.
# Codex tests job tfa-bughunt-1130-1111-general on codex-build-tfa-bughunt-1130-1111-general-1130-1642 ( 4 files changed, 100 insertions(+))

Added four test files covering findings **3, 7, 8, and 9**. All are marked as expected failures.

| Finding | Test and current failure |
|---|---|
| **3 — Mid-run backup** | [codex-tfa-run-backup.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-run-backup.test.ts): the restored run is `undefined`, so its recorded route is lost. |
| **7 — Removed draft returns** | [codex-tfa-removed-draft.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-removed-draft.test.ts): the merge writes the old draft where the durable value should remain `null`. |
| **8 — Run control activation** | [codex-tfa-run-activation.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-run-activation.spec.ts): neither End nor Unlock click activation provides a confirmation with a Cancel button. This simulates accessibility click activation; it is not a physical VoiceOver test. |
| **9 — Offline demo** | [codex-tfa-offline-demo.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-offline-demo.spec.ts): after first load with no plan selected, an unseen Quick exercise shows **0** demo frames instead of **2** offline. |

No new tests were needed for findings **1** and **4**: [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts) covers them. Finding **5** is covered by [codex-tf-backup-retained-edit.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-backup-retained-edit.test.ts), and **6** by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts). Findings **2**, **10**, and **11** were excluded as requested: run recovery read, cable stations, and stack add-on plateau respectively.

`npx vitest run` reported **2 expected failures**. The final phone run reported **21 passed as expected failures** across the configured profiles; a diagnostic run without the markers exposed the failures above. The report was read from the adjacent AnyGym repository because it was absent from this checkout. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-offline-demo.spec.ts tests/codex-tfa-run-activation.spec.ts
  21 passed (2.1m)

Failures (first lines of each):

 Test Files  2 passed (2)
      Tests  2 expected fail (2)
   Start at  16:51:45
   Duration  234ms (transform 48%, import 39%, tests 11%, worker 2%)

