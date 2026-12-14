STATUS: HANDLED by Claude Dec 14: FIX FIRST: tests/codex-tfa-finisher-last-exercise.spec.ts uses page.waitForTimeout(500) (line 46 of the diff): wait on a state instead; not merged
# Codex tests job tfa-audit-audit-commits-20261212-3-471805 on codex-build-tfa-audit-audit-commits-20261212-3-471805-1214-0003 ( 1 file changed, 48 insertions(+))

Added [codex-tfa-finisher-last-exercise.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-finisher-last-exercise.spec.ts) for the report’s only MAJOR finding, **finding 1**. It covers both paths: turning off the finisher and removing one finisher move after all original exercises have been removed.

With the expected-failure markers temporarily removed, both tests failed on all seven phone profiles at the intended assertion:

> Expected: > 0  
> Received: 0

With `test.fail()` restored, the final phone run reported **14 passed as expected failures**. TypeScript checking passed. No unit tests were added, so there were no new Vitest tests to run. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-finisher-last-exercise.spec.ts
  14 passed (2.6m)

Failures (first lines of each):
