STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: keep test 1 (run setup read failure has no Retry, useRunSetup.ts:20-23); drop test 2 (preview read failure), which is the same as #11's test.
# Codex tests job tfa-audit-audit-theme-empty-and-error-states-2026112 on codex-build-tfa-audit-audit-theme-empty-and-error-states-2026112-1130-1119 ( 1 file changed, 56 insertions(+))

Added [codex-tfa-read-errors.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-read-errors.spec.ts), with one named expected-failure test for each MAJOR finding:

- **Finding 1 — run-settings read:** After an injected read failure, the test expects Retry, then selects a 10 km goal and starts the run. Today it fails because the **Retry button is not found**.
- **Finding 2 — Preview read:** After an injected plan-state read failure, the test expects an error, Back and Retry, followed by the plan deck. Today it fails because the **read-error message is not found**.

With the expected-failure markers in place, the phone runner reported **14 passed** across seven iPhone and Android profiles. Before adding the markers, both tests failed at the stated assertions on every profile. No unit tests were added, so there were no Vitest tests to run. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-read-errors.spec.ts
  14 passed (1.5m)

Failures (first lines of each):
