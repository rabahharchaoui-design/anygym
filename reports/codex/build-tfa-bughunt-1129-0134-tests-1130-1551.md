STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: runs 'playwright test --list' inside Vitest (slow, 30 s), checks a harness limit documented in tests/helpers/monkey.ts:19-20.
# Codex tests job tfa-bughunt-1129-0134-tests on codex-build-tfa-bughunt-1129-0134-tests-1130-1551 ( 2 files changed, 54 insertions(+))

Added two expected-failure tests:

- [codex-tfa-matrix-discovery.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-matrix-discovery.test.ts) covers finding **9**. Before marking it expected to fail, it reported: **“Pixel 7 missing UI tests … expected 921 to be 0.”** The marked test passes as an expected failure under Vitest. It checks default discovery; it does not check the CI workflow.
- [codex-tfa-monkey-touch.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-monkey-touch.spec.ts) covers the touch-driver portion of finding **10**. Before marking it expected to fail, all seven phone profiles reported: **“swipes must send touchmove events: Expected > 0, Received 0.”** The marked test passed as an expected failure on all seven profiles. It does not add the missing Run monkey scenarios.

The remaining findings:

1. **Finish omits a submitted set:** already covered by `codex-cross-tab-submission-evidence.test.ts`; its existing case remains an expected failure.
2. **Run recovery read:** skipped as requested; it has a tests-first job.
3. **Retry shows a different weight:** the existing `codex-2.0l.test.ts` covers the reported bar-change scenario, and its three Retry tests pass. The current row code preserves the submitted load, so the report appears outdated for this checkout.
4. **Lower-revision draft discarded:** already covered by expected failures in `codex-cross-tab-submission-evidence.test.ts`.
5. **Overlapping checks:** skipped as requested; the SV1 test covers the interleaving.
6. **Backup omits a correction:** skipped as requested; the SV4 test and `codex-backup-arriving-correction.test.ts` cover it.
7. **Known regressions marked expected-failure:** those cases already exist. I left them unchanged; converting them to ordinary tests is work for after the defects are fixed.
8. **Run process-kill coverage:** I did not reproduce a recovery defect from an abrupt kill, so I wrote no expected-failure test. The missing kill coverage remains unaddressed.
11. **Migration fixture:** independently frozen v4 and v11 Codex fixtures already cover this; the v4 Vitest passes.
12. **Muscle-list completeness:** minor, outside the requested MAJOR findings.

The existing cross-tab, backup and frozen-v4 Vitest files ran with three passing tests and five expected failures. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-monkey-touch.spec.ts
  7 passed (1.0m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  15:56:13
   Duration  1.33s (tests 99%, transform 1%)

