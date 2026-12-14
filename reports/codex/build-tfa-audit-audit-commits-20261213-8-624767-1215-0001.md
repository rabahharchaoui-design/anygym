STATUS: HANDLED by Claude Dec 15: APPROVED tests only (two expected-fail unit tests with reasons: an older import duplicates after a set note change; a skipped exercise sharing a legacy hash), merged into s4-run Dec 15 by the orchestrator after tsc, the test run and the gates
# Codex tests job tfa-audit-audit-commits-20261213-8-624767 on codex-build-tfa-audit-audit-commits-20261213-8-624767-1215-0001 ( 1 file changed, 62 insertions(+))

Added [codex-tfa-legacy-import-review.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-legacy-import-review.test.ts) with two named expected failures:

- **Finding 1 — changed set note on an older import:** the test seeds the previous version’s hash and reimports with an edited note. Today it fails with `expected 2 to be 1`: a duplicate session is written.
- **Finding 2 — skipped exercise in a legacy collision:** the test checks that the remaining candidate is held for review. Today it fails with `expected true to be false`: the candidate is marked already imported.

`npx vitest run` passed with both tests reported as expected failures. No phone tests were needed. No commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  00:02:54
   Duration  290ms (transform 46%, import 41%, tests 12%, worker 2%)

