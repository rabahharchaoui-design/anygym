STATUS: HANDLED by Claude Dec 22: tests-only backlog from the old audit jobs; not merged (generators are off; its findings are covered by the TF1 batches or parked).
# Codex tests job tfa-audit-audit-screen-history-20261214-721701 on codex-build-tfa-audit-audit-screen-history-20261214-721701-1216-0010 ( 1 file changed, 25 insertions(+))

Added [codex-tfa-import-uncertainty-reason.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-import-uncertainty-reason.spec.ts:7) for the report’s only MAJOR finding. It imports an uncertain set, reopens the workout in History, and checks that the original reason is visible.

The test is marked `test.fail`. The phone runner reported **7 expected failures** across the device matrix. A diagnostic run without the marker confirmed the same failure on each profile:

> Expected substring: “Hard to read: 6 or 8”  
> Received: “1Not sure35 lb × 6”

The other report findings are MINOR and were outside the requested scope. No unit tests were added, so there were none to run with Vitest. Nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-import-uncertainty-reason.spec.ts
  7 passed (1.6m)

Failures (first lines of each):
