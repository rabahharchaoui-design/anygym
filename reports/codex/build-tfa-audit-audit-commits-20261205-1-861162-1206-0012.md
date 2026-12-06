STATUS: HANDLED Dec 6: reviewed and typechecked by Claude, APPROVED and merged into s4-run (tests only). test.fail spec reproduced on iPhone 15 (saved session holds only the searched exercise, kept pick lost); tsc 0 errors, scripts tests 73 pass, merge clean, no sleeps; SPEC 20.3 calls Search "the escape" so G may decide keep-vs-leave.
# Codex tests job tfa-audit-audit-commits-20261205-1-861162 on codex-build-tfa-audit-audit-commits-20261205-1-861162-1206-0012 ( 1 file changed, 35 insertions(+))

Added [codex-tfa-builder-search.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-builder-search.spec.ts:9) for the report’s only major finding, **finding 1**. It checks that an exercise added in the builder and the selected duration survive searching for and adding another exercise.

The diagnostic phone run reproduced the finding on all seven profiles. The saved session contained only `dumbbell-bench-press`; the assertion expected it also to contain `barbell-back-squat`. The duration assertion follows that check and was therefore not reached.

The test is marked with `test.fail()`. With that marker, the phone runner reported seven expected failures as passes. No unit tests were added, and nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-builder-search.spec.ts
  7 passed (1.4m)

Failures (first lines of each):
