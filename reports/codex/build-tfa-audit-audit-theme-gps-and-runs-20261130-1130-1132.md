STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: asserts the whole confirmed GPS gap is not moving time, but PLAN 4.4a deliberately keeps the first 15 s of a gap (tracker.ts:15-17, summary.ts DASHED_NOTE); needs G's decision before a test pins the opposite.
# Codex tests job tfa-audit-audit-theme-gps-and-runs-20261130 on codex-build-tfa-audit-audit-theme-gps-and-runs-20261130-1130-1132 ( 1 file changed, 47 insertions(+))

Added [codex-tfa-gps-gap-time.test.ts](/Users/rabah/projects/anygym-codex-build2/src/hooks/__tests__/codex-tfa-gps-gap-time.test.ts) for finding 1, the report’s only MAJOR finding. It covers the saved moving time and a time goal after a confirmed 60-second GPS gap.

Both tests reproduced the reported defect before being marked `it.fails`:

- Saved moving time: **expected 290 seconds; received 305**.
- Five-minute goal: **expected 10 seconds remaining; received “Goal reached.”**

The requested Vitest run passes with **2 expected failures**. No phone spec was added, so no phone-test request was needed. No commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  11:33:36
   Duration  210ms (tests 71%, transform 17%, import 10%, worker 1%)

