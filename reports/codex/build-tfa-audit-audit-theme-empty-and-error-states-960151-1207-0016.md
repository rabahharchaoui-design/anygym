STATUS: HANDLED by Claude Dec 8: APPROVED tests only, merged into s4-run Dec 8
# Codex tests job tfa-audit-audit-theme-empty-and-error-states-960151 on codex-build-tfa-audit-audit-theme-empty-and-error-states-960151-1207-0016 ( 1 file changed, 23 insertions(+))

Added [codex-tfa-replace-preferences.test.ts](/Users/rabah/projects/anygym-codex-build2/src/screens/workout/__tests__/codex-tfa-replace-preferences.test.ts) for the report’s only MAJOR finding: Replace offers a choice before saved preferences have been read.

The unmarked test failed today with:

> `AssertionError: expected … not to contain 'data-testid="swap-choice-front-squat"'`

The rendered sheet contained a selectable Front Squat row. With `it.fails` restored, `npx vitest run` reported **1 expected failure**.

The test covers the initial pending-read state. It does **not** cover a failed read or retry: I requested phone runs for that scenario, but the helper’s summaries did not expose an assertion message, so I removed the unverified phone test. No commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  00:24:58
   Duration  2.32s (transform 57%, import 41%, worker 2%)

