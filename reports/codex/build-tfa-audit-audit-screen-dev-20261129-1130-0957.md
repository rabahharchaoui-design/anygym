STATUS: HANDLED Dec 1: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. dev load preview writes to the real active gym (EquipmentWeightSheet.tsx:62 via LoadsDevScreen.tsx). Real, five parameterised expected fails with a comment.
# Codex tests job tfa-audit-audit-screen-dev-20261129 on codex-build-tfa-audit-audit-screen-dev-20261129-1130-0957 ( 1 file changed, 56 insertions(+))

Added [codex-tfa-load-preview.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-load-preview.spec.ts:1) for **finding 1**, the report’s only MAJOR finding. It checks that using each load-preview prompt leaves the active gym’s saved equipment answers unchanged.

The diagnostic run reproduced the finding on all seven phone profiles. Each case failed at `expect(received).toEqual(expected)` because the saved gym changed:

- Smith: `bars.smith` changed from `null` to `0`.
- EZ curl: `bars.ez_curl` changed from `null` to `25`.
- Trap bar: `bars.trap` changed from `null` to `25`.
- Stack: an answer appeared under `equipmentWeights.lat_pulldown`.
- Plate machine: an answer appeared under `equipmentWeights.leg_press`.

With the named expected-failure markers in place, the phone runner reported **35 passed**: five expected failures across seven profiles. No unit tests were added, so there were none to run with Vitest. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-load-preview.spec.ts
  35 passed (1.0m)

Failures (first lines of each):
