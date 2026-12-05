STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: same removed-draft duplicate as #19.
# Codex tests job tfa-bughunt-1129-0719-saving on codex-build-tfa-bughunt-1129-0719-saving-1130-1605 ( 1 file changed, 29 insertions(+))

Added [codex-tfa-removed-draft.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-removed-draft.test.ts:8) for finding 5. It checks that a clean cached draft does not reappear after another context removes it while localStorage is unavailable.

I ran the assertion before marking it as an expected failure. It failed with **`expected { id: 'old', …(3) } to be undefined`**: the removed draft was written back to IndexedDB. After marking it `it.fails`, `npx vitest run` passed with **1 expected failure**.

The report’s seven findings:

1. **Finish can omit a checked set:** skipped; covered by the excluded SV1 tests-first job.
2. **Two rapid checks can acknowledge only one write:** skipped; covered by the excluded SV1 tests-first job.
3. **Recovery can discard unsaved weight or reps:** skipped; already covered by [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts:47).
4. **Discard followed by Undo can lose a failed submission:** skipped; covered by the excluded SV3 tests-first job.
5. **A removed draft can reappear:** reproduced and tested as described above.
6. **A backup can omit a retained edit:** skipped; covered by the excluded SV4 tests-first job.
7. **A stale “Keep deleted” action can remove a corrected set:** skipped; covered by the excluded SV3 tests-first job.

No phone test was needed for the added unit test. No commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  16:06:58
   Duration  110ms (import 43%, transform 32%, tests 22%, worker 3%)

