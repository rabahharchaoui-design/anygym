STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: both tests assert muscle pair and numbered form tips below the sets on the workout screen; M17 moved them to the Exercise info sheet (info-muscles, info-cues) on purpose and m17.spec.ts asserts the old cards are gone. The expected fail passes for the wrong reason.
# Codex tests job tfa-audit-audit-commits-20261129-9 on codex-build-tfa-audit-audit-commits-20261129-9-1130-0946 ( 1 file changed, 44 insertions(+))

Wrote [codex-tfa-workout-form.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-workout-form.spec.ts) for the report’s only MAJOR finding, **#1**. It contains two named expected failures:

- The workout should show the squat’s front and back muscle pair and muscle line below the sets. Today it fails with `expect(locator).toBeVisible() failed`: the `muscle-pair` element is not found.
- The workout should show the source-backed numbered squat cues below the sets. Today it fails with `expect(locator).toBeVisible() failed`: the ordered list containing the first cue is not found.

The diagnostic run confirmed both failures on all seven phone profiles. With `test.fail()` enabled, all 14 cases were reported as expected failures. TypeScript also passed. No unit tests were added, so there were no new Vitest tests to run. Nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-workout-form.spec.ts
  14 passed (1.5m)

Failures (first lines of each):
