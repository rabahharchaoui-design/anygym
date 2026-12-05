STATUS: HANDLED Dec 1: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. plan preview read failure leaves a blank screen with no Back or Retry (QuickScreen.tsx:261). Real. Keep this one, not #8's copy.
# Codex tests job tfa-audit-audit-theme-empty-and-error-states-2026113 on codex-build-tfa-audit-audit-theme-empty-and-error-states-2026113-1130-1126 ( 1 file changed, 36 insertions(+))

Added [codex-tfa-plan-preview-read.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-plan-preview-read.spec.ts:1) for the report’s only major finding, **#1: a failed plan-preview read leaves a blank screen**. The test injects a failed plan-state read and checks for an explanation, Back, Retry, and a recovered preview.

The finding reproduced on all seven phone profiles. With `test.fail()` temporarily removed, each failed at the intended assertion: `getByText(/could not (read|load)/i)` was not found within 10 seconds. The fault-injection check passed first. With `test.fail()` restored, the phone runner reported **7 expected failures**.

No unit test files were added, so there were no new Vitest tests to run. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-plan-preview-read.spec.ts
  7 passed (1.2m)

Failures (first lines of each):
