STATUS: HANDLED Dec 2: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. ALREADY MERGED on s4-run (failed badge write hides stats); only the STATUS flag is stale.
# Codex tests job tfa-audit-audit-commits-20261130-9 on codex-build-tfa-audit-audit-commits-20261130-9-1130-1805 ( 1 file changed, 44 insertions(+))

Added [codex-tfa-finish-badge-write.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-finish-badge-write.spec.ts:1) for the report’s only MAJOR finding, **#1**. It checks that a badge write failure leaves the saved workout summary visible and that the badge can be awarded on a later visit.

Before marking the test as an expected failure, all seven phone profiles reproduced the issue: `finish-title` was not found while the test expected “Workout saved.” The test confirmed that the injected badge write had been attempted first.

With `test.fail` in place, the phone runner reported **7 passed**, meaning all seven profiles encountered the expected failure. TypeScript checking also passed. No unit test files were added, so there were no new unit tests to run. Nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-finish-badge-write.spec.ts
  7 passed (1.2m)

Failures (first lines of each):
