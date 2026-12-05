STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: device-matrix (design, see #46) and draft-removal duplicate.
# Codex tests job tfa-bughunt-1129-1312-tests on codex-build-tfa-bughunt-1129-1312-tests-1130-1614 ( 2 files changed, 36 insertions(+))

Added two expected-failure tests. Both reproduce their findings when run as ordinary tests; with `it.fails` restored, `npx vitest run` reports **2 expected failures**.

- [codex-tfa-draft-removal.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-draft-removal.test.ts) — finding 6. A clean cached draft is written back after another context removes it. The assertion expected `{}` but received the old `session.lift@0` draft.
- [codex-tfa-device-matrix.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-device-matrix.test.ts) — finding 9. The default configuration should include untagged UI tests on every device. The assertion expected no filtered projects but received Pixel 7, Galaxy compact, Small Android, and 320 floor.

For the other MAJOR findings:

1. **Finish omits a submitted set:** already covered by [codex-cross-tab-submission-evidence.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts).
2. **Run recovery read:** skipped as requested; it has an existing tests-first job.
3. **Lower-revision conflicting draft:** already covered by the cross-tab submission evidence test.
4. **Overlapping checks:** already covered by [codex-tf-saving.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-saving.test.ts), under SV1.
5. **Backup omits a correction:** already covered by [codex-backup-arriving-correction.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-backup-arriving-correction.test.ts) and the SV4 tests-first job.
7. **Expected-failure regressions:** the named tests already cover the reported cases. Converting them to ordinary tests is outside this tests-only job and would fail until the fixes land.
8. **Run kill coverage:** the coverage gap is real, but I did not reproduce an application failure from an ungraceful kill. The recovery-read portion is assigned elsewhere; I wrote no test for the gap alone.
10. **Monkey coverage:** the Run case and touch-driven swipes are absent. I did not reproduce a broken run gesture, so I wrote no test claiming that behavior fails.
11. **Migration fixture:** already covered by the independent frozen-schema tests, including [codex-migration-frozen-v11.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-migration-frozen-v11.spec.ts).

No phone tests were added or run, and no commit was made.
## Checks

 Test Files  2 passed (2)
      Tests  2 expected fail (2)
   Start at  16:15:48
   Duration  191ms (tests 69%, transform 16%, import 13%, worker 1%)

