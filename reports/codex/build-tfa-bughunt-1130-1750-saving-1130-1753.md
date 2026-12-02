STATUS: HANDLED Dec 2: reviewed by Claude, REJECTED: Removed-draft duplicate (SV2/SV2fix2 territory, PLAN SV2); 11 earlier copies rejected.
# Codex tests job tfa-bughunt-1130-1750-saving on codex-build-tfa-bughunt-1130-1750-saving-1130-1753 ( 1 file changed, 26 insertions(+))

Added [codex-tfa-deleted-draft.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-deleted-draft.test.ts:1) for finding 5. It checks that a durable merge does not restore a clean cached draft after another context removes it.

`npx vitest run` reports **1 expected failure**. With the expected-failure marker temporarily removed, the test failed at the intended assertion: expected the stored draft value to be `null`, but received JSON containing the old `53 lb × 8` draft.

The report’s other findings received no new test:

1. **Finish omits a checked set:** excluded as SV1.
2. **Rapid checks share an acknowledgement:** excluded as SV1.
3. **Recovery discards a lower-revision conflicting draft:** already covered by [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts:47).
4. **Discard and Undo lose a failed submission:** excluded as SV3.
6. **Backup omits a retained edit:** excluded as SV4.
7. **Stale “Keep deleted” removes a corrected set:** excluded as SV3.

No phone test was added, so no phone test request was submitted. Nothing was committed.
## Checks

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  17:55:13
   Duration  116ms (import 44%, tests 29%, transform 25%, worker 3%)

