STATUS: HANDLED by Claude Dec 22: tests-only backlog from the old audit jobs; not merged (generators are off; its findings are covered by the TF1 batches or parked).
# Codex tests job tfa-audit-audit-screen-run-20261214-701558 on codex-build-tfa-audit-audit-screen-run-20261214-701558-1216-0017 ( 2 files changed, 89 insertions(+))

Added tests for the two eligible major findings. Both fail today for the reported reasons and are marked as expected failures.

1. **Pending finish:** [codex-tfa-run-pending-save.test.ts](/Users/rabah/projects/anygym-codex-build2/src/hooks/__tests__/codex-tfa-run-pending-save.test.ts) holds the finish write open and attempts to resume. The failure was `expected 'running' to be 'paused'`.

2. **Malformed recovery:** No test added. This falls under the run recovery-read work the request explicitly excluded.

3. **Initial save failure:** The same unit file checks the warning flag after both quota-retry attempts fail. Its failure was `expected false to be true`. [codex-tfa-run-first-save.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-run-first-save.spec.ts) checks the visible warning; it failed because the warning element was not found.

The final Vitest run passed with **2 expected failures**. The phone runner passed all **7 profiles** with the screen test marked as an expected failure; its unmarked run reproduced the missing warning on every profile. The request and result files were removed, and no commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-run-first-save.spec.ts
  7 passed (1.4m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  00:23:45
   Duration  586ms (tests 59%, transform 32%, import 8%, worker 1%)

