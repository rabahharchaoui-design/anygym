STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: keep src/lib/run/__tests__/codex-tfa-uneven-record.test.ts (fastest 5 km window never starts between samples, efforts.ts); drop tests/codex-tfa-warmup-uncertainty.spec.ts (same bug as #5 test 1).
# Codex tests job tfa-audit-audit-theme-history-and-records-20261129 on codex-build-tfa-audit-audit-theme-history-and-records-20261129-1130-1134 ( 2 files changed, 41 insertions(+))

Both MAJOR findings remain open and now have named expected-failure tests.

- **Finding 1 — uneven-pace run record:** [codex-tfa-uneven-record.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/run/__tests__/codex-tfa-uneven-record.test.ts) checks the fastest 5 km when its start falls between GPS samples. Before marking it expected to fail, Vitest reported: `expected 2000.0000000000002 to be close to 1500`. The final Vitest run passed with one expected failure.

- **Finding 2 — imported uncertain warm-up:** [codex-tfa-warmup-uncertainty.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-warmup-uncertainty.spec.ts) imports a synthetic uncertain warm-up and checks its History row. Before marking it expected to fail, all seven phone profiles reported that the expected `Not sure` element was not found. The final phone run passed on all seven profiles with the failure expected.

The report’s other two findings are MINOR and were outside this job’s scope. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-warmup-uncertainty.spec.ts
  7 passed (1.2m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  11:38:29
   Duration  105ms (transform 59%, import 26%, tests 8%, worker 7%)

