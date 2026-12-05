STATUS: HANDLED Dec 1: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. a partial or swapped plan day is treated as the 'last time' for the vs-last percent (vsLast.ts:30-34). Real by the no bad data rule; the helper read it as partly deliberate: mention to G when merging.
# Codex tests job tfa-audit-audit-commits-20261130-2 on codex-build-tfa-audit-audit-commits-20261130-2-1130-0955 ( 1 file changed, 22 insertions(+))

Finding **1** is still open. I added two expected-failure tests in [codex-tfa-plan-volume-comparison.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-plan-volume-comparison.test.ts):

- A partial plan day must not produce a volume comparison against the full day. The unmarked test failed with **`expected 400 to be null`**.
- A swapped plan day must be skipped in favor of an earlier workout with the same logged lifts. The unmarked test failed with **`expected 'swapped' to be 'matching'`**.

After marking both `it.fails`, `npx vitest run` passed with **2 expected failures**. No phone tests were needed.

The existing [vsLast-m18b.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/vsLast-m18b.test.ts) expects a comparison between different lifts on the same plan day. That expectation and SPEC 17.2’s plan-day wording will need reconciliation with the report’s requested behavior when the finding is fixed. The report’s other three findings are MINOR, so they were outside this job’s scope.
## Checks

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  09:56:52
   Duration  122ms (transform 69%, import 20%, tests 8%, worker 3%)

