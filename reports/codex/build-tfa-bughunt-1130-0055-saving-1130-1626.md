STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: removed-draft duplicate (see #19).
# Codex tests job tfa-bughunt-1130-0055-saving on codex-build-tfa-bughunt-1130-0055-saving-1130-1626 ( 1 file changed, 33 insertions(+))

Added [codex-tfa-removed-draft.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-removed-draft.test.ts), covering finding 5: a stale, clean draft must not reappear after another context removes it. Vitest reports **one expected failure**. With the expected-failure marker temporarily removed, the test failed because the durable value contained the old 53 lb × 7 draft instead of `null`.

The other findings already have tests, so I added no duplicates. I ran temporary copies of those tests without their expected-failure markers to read their current failures:

1. **Finish omits a checked set:** [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts) — Finish resolved with `{ saved: true, sets: 1 }` instead of rejecting.
2. **Two checks share an acknowledgement:** same file — expected `['first', 'second']`; only `['first']` was saved. The test reproduces the queue interleaving, not whether ordinary phone taps reach it.
3. **Recovery loses a lower-revision draft:** [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts) — expected one remaining draft; got zero.
4. **Discard and Undo lose input:** [codex-tf-saving-sv3.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-saving-sv3.test.ts) — Discard returned an Undo action instead of refusing; after failed draft restoration, Undo reported success but recovery returned an empty list.
5. **Removed draft reappears:** the new test above — expected `null`; received the removed draft.
6. **Backup omits a retained edit:** [codex-tf-backup-retained-edit.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-backup-retained-edit.test.ts) — expected the retained correction after restore; got `[]`.
7. **Stale Keep deleted removes a correction:** [codex-tf-saving-sv3.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tf-saving-sv3.test.ts) — expected the corrected set; got `undefined`, for both value and type edits.

No phone test was added or run; the new test exercises the durable merge directly. No commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  16:27:47
   Duration  108ms (tests 55%, import 21%, transform 21%, worker 3%)

