STATUS: HANDLED by Claude Dec 14: APPROVED tests only (one expected-fail phone test with its reason: builder Search loses the choices when another tab starts a workout), merged into s4-run Dec 14 by the orchestrator after tsc and the gates
# Codex tests job tfa-audit-audit-commits-20261212-8-594165 on codex-build-tfa-audit-audit-commits-20261212-8-594165-1214-0030 ( 1 file changed, 47 insertions(+))

Added [codex-tfa-builder-active-tab.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-builder-active-tab.spec.ts:1) for **finding 1**, the report’s only major finding. It checks that a Quick builder’s selected exercise and 45-minute budget remain available when another tab starts a workout before the user taps Search.

With the expected-failure marker temporarily removed, the test failed at the intended assertion on all seven phone profiles, including iPhone 15 and Android:

> the selected exercise and 45-minute budget remain available after search  
> Expected: true; Received: false

With `test.fail()` restored, all seven profiles passed as expected failures. No unit tests were added, so there were no new Vitest tests to run. Nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-builder-active-tab.spec.ts
  7 passed (1.6m)

Failures (first lines of each):
