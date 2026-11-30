STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: keep only 'a hidden exercise is absent when the same idea is reopened'; drop 'all eight targets' and 'Pick exercises myself' (they test features PLAN Q3a1 and Q8 have not built yet) and 'Undo hide' (unverified).
# Codex tests job tfa-audit-audit-screen-quick-20261129 on codex-build-tfa-audit-audit-screen-quick-20261129-1130-1026 ( 1 file changed, 72 insertions(+))

Added [tests/codex-tfa-quick-audit.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-quick-audit.spec.ts), with a named expected failure for each of the report’s four MAJOR findings.

| Finding | Test coverage | Failure observed today on iPhone 15 |
|---|---|---|
| 1 — Target menu | Checks the eight targets, their no-history order, and the no-history message. | **Best for today** was not found. The later assertions could not yet be reached. |
| 2 — Build-your-own deck | Checks for Add, Skip and search, then adds an exercise and starts the workout. | The **Add** button was not found after tapping Pick exercises myself. The later flow could not yet be reached. |
| 3 — Stale ideas after hide | Hides an exercise, returns to the ideas and reopens the same idea. | Expected the card not to contain `barbell-back-squat`; it still did. |
| 4 — Undo discards a later swap | Hides a card, swaps its replacement, then checks that Undo preserves the swap or has expired. | Expected `Smith_Machine_Stiff-Legged_Deadlift`; Undo restored `barbell-straight-leg-romanian-deadlift`. |

The phone runner reported **28 expected failures passing** across seven profiles. A temporary unmarked run confirmed the underlying failures; the expected-failure markers were restored afterward. No unit tests were added, so there were none to run with Vitest. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-quick-audit.spec.ts
  28 passed (2.2m)

Failures (first lines of each):
