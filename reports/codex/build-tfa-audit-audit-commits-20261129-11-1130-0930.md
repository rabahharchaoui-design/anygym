STATUS: NEW (tests only, quick-checked on the phones; Claude merges)
# Codex tests job tfa-audit-audit-commits-20261129-11 on codex-build-tfa-audit-audit-commits-20261129-11-1130-0930 ( 1 file changed, 41 insertions(+))

Added [codex-tfa-exercise-title.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-exercise-title.spec.ts:1) for the report’s only MAJOR finding: at 320 points and 130% text, a two-line exercise name must remain visible with the current set after scrolling.

The diagnostic run reproduced the finding on all three iPhone profiles. The current set was exposed, but the title assertion failed:

> exercise name stays visible with the current set  
> Expected: true  
> Received: false

With `test.fail()` restored, the phone runner reported **3 passed**, meaning all three profiles produced the expected failure. No unit tests were added, so there were no new Vitest tests to run. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-exercise-title.spec.ts
  3 passed (47.6s)

Failures (first lines of each):
