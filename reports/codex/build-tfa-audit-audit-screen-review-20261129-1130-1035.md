STATUS: HANDLED Dec 1: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. review race (decision comes back after earlier save) and last card cannot be marked wrong muscles: both real (useCandidateReview.ts decide(), ReviewScreen.tsx all-done branch). test.fail with reasons, no sleeps.
# Codex tests job tfa-audit-audit-screen-review-20261129 on codex-build-tfa-audit-audit-screen-review-20261129-1130-1035 ( 1 file changed, 102 insertions(+))

Created [codex-tfa-review.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-review.spec.ts) with named expected-failure tests for both open MAJOR findings:

- **Finding 1:** Holds candidate saves so A commits while B is pending. The unmarked test failed because B reappeared: `B must not reappear after A commits while B is still pending`.
- **Finding 2:** Marks the final core exercise wrong, then checks that “Wrong muscles” can be saved and exported. The unmarked test failed because `reason-wrong-muscles` was not found on the completion screen.

Both failures reproduced across all seven configured iPhone and Android profiles. With expected-failure markers restored, the phone helper reported **14 passed**. TypeScript checking passed. No unit tests were added, so there were none to run with Vitest. Nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-review.spec.ts
  14 passed (1.5m)

Failures (first lines of each):
