STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: both bugs real (runEngine.ts:284-287 Start allowed while restoring; :351-357 failed Discard loses the summary). Add a one line reason comment directly above the it.fails inside the for loop (line 34) and above the one at the Discard test; skip-reasons.test.ts flags line 34.
# Codex tests job tfa-audit-audit-screen-run-20261129 on codex-build-tfa-audit-audit-screen-run-20261129-1130-1044 ( 2 files changed, 136 insertions(+))

Added tests for the two applicable MAJOR findings:

1. **Restoration race:** [codex-tfa-run-safety.test.ts](/Users/rabah/projects/anygym-codex-build2/src/hooks/__tests__/codex-tfa-run-safety.test.ts) delays the run read and setup read separately, then attempts Start. Both currently fail with: **“Start must be unavailable during restoration: expected { … } to be null.”**
2. **Failed recovery read:** No new test. The job explicitly excludes it, and it is already covered by [codex-tf-run-read.test.ts](/Users/rabah/projects/anygym-codex-build2/src/hooks/__tests__/codex-tf-run-read.test.ts) and [codex-tf-run-read.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tf-run-read.spec.ts).
3. **Failed discard:** The unit test checks that the finished run remains available for retry. It currently fails with: **“the summary remains available for retry: expected null to deeply equal …”** The phone test in [codex-tfa-run-discard.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-run-discard.spec.ts) checks the summary, error, retry, and removal from storage. It currently fails with: **“the summary stays open after the delete fails”** because the summary element is absent.

Vitest reports **3 expected failures**. The phone runner reports **7 expected failures** across its device matrix; a diagnostic run without the marker confirmed the same summary failure on all seven profiles, including iPhone 15 and Android. All tests are marked as expected failures. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-run-discard.spec.ts
  7 passed (1.3m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  3 expected fail (3)
   Start at  10:49:53
   Duration  244ms (tests 71%, transform 17%, import 12%, worker 1%)

