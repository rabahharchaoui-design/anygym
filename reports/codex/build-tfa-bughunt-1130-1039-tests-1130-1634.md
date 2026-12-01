STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: keep tests/codex-tfa-run-accessibility.spec.ts (End and Unlock hold buttons do nothing on an assistive click: HoldButton.tsx has no onClick, useHold.ts); drop src/lib/__tests__/codex-tfa-device-matrix.test.ts (design, see #46).
# Codex tests job tfa-bughunt-1130-1039-tests on codex-build-tfa-bughunt-1130-1039-tests-1130-1634 ( 2 files changed, 53 insertions(+))

Added two test files; no application code was changed and nothing was committed.

- [codex-tfa-run-accessibility.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-run-accessibility.spec.ts) covers **finding 6**, assistive activation of End and Unlock. Both are marked `test.fail`. With those markers temporarily removed, all 14 phone-matrix cases failed because the expected Cancel button was not found in a dialog. The marked run reported 14 expected failures. This simulates an assistive click; physical iPhone VoiceOver remains unverified.
- [codex-tfa-device-matrix.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-device-matrix.test.ts) covers **finding 9**, the default Playwright matrix filter. The unmarked test failed with `expected ['Pixel 7', 'Galaxy compact', 'Small Android', '320 floor'] to deeply equal []`. With `it.fails`, Vitest reports one expected failure. This checks the default configuration; it does not verify CI test discovery or audit individual skips.

For the remaining MAJOR findings:

- **1 and 5:** No new tests; existing [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts) covers both, and they fall under the excluded SV1 work.
- **2:** Excluded run-recovery-read work; existing [codex-tf-run-read.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tf-run-read.spec.ts) covers it.
- **3 and 4:** Already covered by [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts) and [codex-backup-arriving-correction.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-backup-arriving-correction.test.ts), respectively.
- **7:** The cited expected-failure regressions already exist, including the requested Finish and backup cases; converting them to ordinary tests belongs after the defects are fixed.
- **8:** No test added. The hard-kill coverage gap is real, but I could not reproduce an actual process kill through the authorized phone-test workflow, so I cannot claim the recovery behavior fails.
- **10:** No test added. The monkey suite does omit Run and uses mouse drags, but I did not reproduce a failing touch gesture; the coverage gap alone does not establish that the app fails.
- **11:** Already covered by independently frozen migration fixtures in [codex-migration-frozen-v4.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-migration-frozen-v4.test.ts) and [codex-migration-frozen-v11.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-migration-frozen-v11.spec.ts).

`npx vitest run` on the new unit test and `npm run typecheck` passed. The phone request and result files were removed after reading the results.
## Checks
Phone tests run by the helper: tests/codex-tfa-run-accessibility.spec.ts
  14 passed (1.8m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  16:40:11
   Duration  192ms (tests 89%, transform 7%, import 2%, worker 1%)

