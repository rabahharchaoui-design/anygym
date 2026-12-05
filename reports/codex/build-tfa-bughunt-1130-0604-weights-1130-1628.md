STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: dumbbell-unit spec copy plus draft-removal duplicate.
# Codex tests job tfa-bughunt-1130-0604-weights on codex-build-tfa-bughunt-1130-0604-weights-1130-1628 ( 2 files changed, 42 insertions(+))

Added two expected-failure tests. Both reproduce their report findings, and both passed when run in their final expected-failure form.

| Finding | Result |
|---|---|
| **1 — Finish omits a submitted set** | No new test: already covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts). |
| **2 — Recovery discards unsaved input** | No new test: lower-revision conflicts are covered by [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts). |
| **3 — Removed draft reappears** | Added [codex-tfa-draft-removal.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-draft-removal.test.ts). Before marking it expected, Vitest failed with `expected { session: { 'lift@0': … } } to be null`: the old 53 lb draft was restored. |
| **4 — Backup omits a retained correction** | No new test: already covered by [codex-tf-backup-retained-edit.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-backup-retained-edit.test.ts). |
| **5 — Cable stations share a setting** | Skipped as requested; already has a tests-first job. |
| **6 — Cached dumbbell range gets the wrong unit** | Added [codex-tfa-dumbbell-unit.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-dumbbell-unit.spec.ts). Before marking it expected, the phone test failed with `expected … toBeNull(); Received: {"max": 50, "min": 5, "step": 5}` after the gym changed to kg. |
| **7 — Stack add-ons cause a false plateau** | Skipped as requested; already has a tests-first job. |

The final Vitest run reported **1 expected failure**. The phone helper reported **3 passed** for the marked test; the initial unmarked run reproduced the failure on iPhone SE, iPhone 15, and iPhone 17 Pro Max. The helper did not report an Android result.

No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-dumbbell-unit.spec.ts
  3 passed (55.8s)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  16:32:47
   Duration  109ms (import 49%, transform 34%, tests 11%, worker 6%)

