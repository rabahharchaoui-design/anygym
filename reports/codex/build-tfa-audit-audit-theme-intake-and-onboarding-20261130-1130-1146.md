STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: keep src/db/__tests__/codex-tfa-intake-rebuild.test.ts and src/lib/__tests__/codex-tfa-intake-skip.test.ts; drop tests/codex-tfa-intake-skip.spec.ts (48 line brittle walk through every intake step; #2 covers the same bug from a seeded draft).
# Codex tests job tfa-audit-audit-theme-intake-and-onboarding-20261130 on codex-build-tfa-audit-audit-theme-intake-and-onboarding-20261130-1130-1146 ( 3 files changed, 104 insertions(+))

Both major findings are still open. I added three tests and marked each as an expected failure:

1. **Rebuild uses the old gym’s equipment.** [codex-tfa-intake-rebuild.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-intake-rebuild.test.ts) switches from a full gym to an empty home gym before rebuilding after a focus change. Today it fails with `expected [ 'barbell_rack', 'flat_bench', … ] to deeply equal []`.

2. **Skip the rest discards Knees.** [codex-tfa-intake-skip.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-intake-skip.test.ts) checks the reducer and generated-plan input. [codex-tfa-intake-skip.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-intake-skip.spec.ts) checks the phone flow, saved answer, and reveal. Both fail today with `expected undefined to deeply equal ['knees']`.

Vitest reported **2 expected failures**. The phone helper confirmed the same missing-answer failure on all seven profiles, including iPhone 15 and Android; with the expected-failure marker, it reported **7 passed**. TypeScript also passed. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-intake-skip.spec.ts
  7 passed (1.3m)

Failures (first lines of each):

 Test Files  2 passed (2)
      Tests  2 expected fail (2)
   Start at  11:52:01
   Duration  190ms (transform 52%, import 40%, tests 6%, worker 2%)

