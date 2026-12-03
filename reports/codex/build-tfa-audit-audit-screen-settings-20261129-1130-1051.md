STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: keep unit test 'undoes a unit change without undoing a later plate color choice' (equipment.ts:122) and spec 'clearing the heaviest dumbbell removes the old rack' (GymEquipment.tsx:56); drop unit test 'does not invent a metric rack' (contradicts documented behavior equipment.ts:80-88) and spec 'Settings edits a saved Smith bar answer' (feature not built, PLAN item 7.2).
# Codex tests job tfa-audit-audit-screen-settings-20261129 on codex-build-tfa-audit-audit-screen-settings-20261129-1130-1051 ( 2 files changed, 75 insertions(+))

Wrote expected-failure tests for all four MAJOR findings in the report:

- **Finding 1 — clearing the dumbbell range:** [codex-tfa-gym-settings.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-gym-settings.spec.ts) checks that clearing Heaviest removes the saved rack. Today it fails with `expected null; received {"max":50,"min":5,"step":5}`.
- **Finding 2 — unit change invents a rack:** [codex-tfa-gym-units.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-gym-units.test.ts) checks a custom 5–30 lb hotel rack. Today it fails with `expected { min: 2, max: 24, step: 2 } to be null`.
- **Finding 3 — unit Undo erases a later edit:** The same unit-test file checks that a later colored-plates choice survives Undo. Today it fails with `expected 'black' to be 'color'`.
- **Finding 4 — no equipment-weights editor:** The phone spec checks the Settings route, a Smith weight edit, and the resulting load calculation. Today it fails because the `Equipment weights` button is not found.

The unmarked phone reproductions failed for those reasons on all seven profiles. With the expected-failure markers restored, the phone helper reported **14 passed**; Vitest reported **2 expected failures**. TypeScript checking passed. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-gym-settings.spec.ts
  14 passed (1.5m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  11:03:00
   Duration  169ms (transform 48%, import 40%, tests 11%, worker 1%)

