STATUS: HANDLED by Claude Dec 15: APPROVED tests only (one expected-fail phone test with its reason: Undo of Hide after swapping its replacement), merged into s4-run Dec 15 by the orchestrator after tsc and the gates
# Codex tests job tfa-audit-audit-commits-20261214-5-368294 on codex-build-tfa-audit-audit-commits-20261214-5-368294-1215-0014 ( 1 file changed, 35 insertions(+))

Added [codex-tfa-hide-swap-undo.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-hide-swap-undo.spec.ts:10) for the report’s only MAJOR finding. It checks Hide → swap the replacement → Undo, including the saved hide, full deck and started workout. The test is marked as an expected failure.

The phone runner reported **7 expected failures** across its iPhone and Android configurations. In a diagnostic run without the marker, all seven failed on the intended deck assertion: Undo added `Barbell_Bench_Press_-_Medium_Grip` alongside the selected `Machine_Bench_Press`. The helper reported that first failure for each configuration; it did not expose the later workout assertion’s result.

An unmerged test covers the same gestures but checks only the visible card, so it does not catch the extra deck entry. No unit tests were added, and no commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-hide-swap-undo.spec.ts
  7 passed (1.2m)

Failures (first lines of each):
