STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: keep tests/codex-tfa-redo-schedule.spec.ts (a stale redo draft at its reveal resumes, IntakeScreen.tsx:~103); drop src/db/__tests__/codex-tfa-intake-answers.test.ts (test 1 repeats #13's bug, test 2 contradicts the documented saveIntake rule 'apply only while no workout was logged').
# Codex tests job tfa-audit-audit-theme-intake-and-onboarding-20261129 on codex-build-tfa-audit-audit-theme-intake-and-onboarding-20261129-1130-1140 ( 2 files changed, 72 insertions(+))

Added tests for all three MAJOR findings. Each is marked as an expected failure and was run first without that marker to verify the failure.

1. **Knees lost on Skip the rest** — [codex-tfa-intake-answers.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-intake-answers.test.ts:21) checks the saved profile and generator input. Both returned `undefined` instead of `['knees']`; the answer was also marked skipped.
2. **Schedule resumes a full redo’s reveal** — [codex-tfa-redo-schedule.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-redo-schedule.spec.ts:8) checks the requested screen and saved profile. The screen assertion received `reveal` instead of `weekdays`.
3. **Equipment changes lost for a used gym** — [codex-tfa-intake-answers.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-intake-answers.test.ts:36) checks that removing the cable station updates the gym while retaining its workout. The saved equipment still contained `cable_station`.

The final Vitest run passed with **2 expected failures**. The phone helper passed the marked test on its three reported iPhone profiles; it did not report an Android run. Only the two new test files remain, and no commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-redo-schedule.spec.ts
  3 passed (1.1m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  11:44:12
   Duration  201ms (transform 45%, import 39%, tests 15%, worker 1%)

