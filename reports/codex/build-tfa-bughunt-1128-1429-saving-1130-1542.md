STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: removed-draft test: bug real (drafts.ts:210) but SV2fix2 adds durable removal markers for it; would pass unexpectedly once SV2fix2 merges. Nine near copies in this batch.
# Codex tests job tfa-bughunt-1128-1429-saving on codex-build-tfa-bughunt-1128-1429-saving-1130-1542 ( 1 file changed, 26 insertions(+))

Added [codex-tfa-removed-draft.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-removed-draft.test.ts), an expected-failure test for finding 5. It reproduces a clean cached draft being written back to IndexedDB after another context removed it.

| Finding | Result |
|---|---|
| 1. Finish omits a checked set | Already covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts). |
| 2. Rapid checks share an acknowledgement | Already covered by the same test file. |
| 3. Recovery discards unsaved values | Already covered by [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts). |
| 4. Discard and Undo lose a submission | Already covered by the SV3 tests in [codex-tf-saving-sv3.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-saving-sv3.test.ts). |
| 5. Removed draft reappears | Reproduced by the new test. The assertion fails with `expected { session: { 'lift@0': … } } to deeply equal {}`: the removed 73 lb, 11-rep draft is restored. |
| 6. Backup omits a retained edit | Already covered by the SV4 test in [codex-tf-backup-retained-edit.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-backup-retained-edit.test.ts). |
| 7. Stale “Keep deleted” removes a correction | Already covered by the SV3 tests. |

The new test passed as **one expected failure** under `npx vitest run`; I also ran it without the expected-failure marker to read the assertion above. No phone test was added, so no Playwright request was needed. No commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  15:43:58
   Duration  120ms (import 45%, transform 29%, tests 23%, worker 3%)

