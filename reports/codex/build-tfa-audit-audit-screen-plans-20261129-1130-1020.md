STATUS: HANDLED Dec 1: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. a saved generated plan disappears from Plans once a curated plan is chosen (PlansScreen.tsx:26,43-52). Real.
# Codex tests job tfa-audit-audit-screen-plans-20261129 on codex-build-tfa-audit-audit-screen-plans-20261129-1130-1020 ( 1 file changed, 45 insertions(+))

Added [codex-tfa-saved-generated-plan.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-saved-generated-plan.spec.ts) for the report’s only MAJOR finding, **finding 1**. It creates a generated plan, switches to a curated plan, and checks that the saved plan remains selectable.

The diagnostic run reproduced the finding on all seven phone profiles, including iPhone 15 and Android. After confirming that the generated plan remained saved, the test failed with:

> the saved generated plan remains in the Plan list: `expect(locator).toBeVisible()` failed — element not found.

With `test.fail()` restored, the phone runner reported **7 passed as expected failures**. No unit tests were added, so there were no new Vitest tests to run. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-saved-generated-plan.spec.ts
  7 passed (1.4m)

Failures (first lines of each):
