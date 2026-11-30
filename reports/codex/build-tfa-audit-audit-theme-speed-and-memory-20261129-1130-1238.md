STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: wall clock budget (2 s, performance.now) and a 100 x 7200 point fixture in unit and phone specs: slow and flaky by design.
# Codex tests job tfa-audit-audit-theme-speed-and-memory-20261129 on codex-build-tfa-audit-audit-theme-speed-and-memory-20261129-1130-1238 ( 2 files changed, 81 insertions(+))

The audit has one MAJOR finding, and it remains reproducible: run records become slow with a long GPS history.

- [codex-tfa-record-speed.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/run/__tests__/codex-tfa-record-speed.test.ts) isolates the calculation for 100 separate two-hour runs. With the expected-failure marker temporarily removed, it failed with: `records calculation took 7620 ms: expected 7620.019792 to be less than 2000`. The final Vitest run reports **1 expected failure**.
- [codex-tfa-run-record-speed.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-run-record-speed.spec.ts) measures the History-to-records screen with the same size history. Unmarked, it failed the timing assertion on all seven phone profiles; iPhone 15 reported `records screen took 13704 ms after the tap`, expected under 2000 ms. With the marker restored, the runner reported **7 passed**, reflecting the expected failures.

The 2-second limit is a test threshold borrowed from the existing cold-start budget; SPEC does not set a numerical deadline for run records. TypeScript checking passed. No changes were committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-run-record-speed.spec.ts
  7 passed (1.2m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  12:46:09
   Duration  7.40s (tests 100%)

