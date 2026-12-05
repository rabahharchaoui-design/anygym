STATUS: HANDLED Nov 30: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master.
# Codex tests job tfW8plateau on codex-build-tfW8plateau-1129-2007 ( 1 file changed, 29 insertions(+))

Added [codex-tf-plateau-stack.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tf-plateau-stack.test.ts) with three named expected failures for PLAN 3.8 and weights audit MAJOR 8. Before marking them `it.fails`, each failed for the intended reason:

- **Increasing resistance from 125 to 150 lb at the same pin** returned a lighter plateau recommendation. Failure: `AssertionError: expected { key: 'lat-pulldown||stack', …(4) } to be null`.
- **Equal 150 lb resistance with different pin/add-on splits** failed to produce a plateau recommendation. Failure: `AssertionError: expected undefined to be 'lighter' // Object.is equality`.
- **A genuine plateau at 150 lb** was explained as 100 lb. Failure: `Expected: "Lat pulldown felt hard twice in a row at 150 lb."` / `Received: "Lat pulldown felt hard twice in a row at 100 lb."`

The requested Vitest run passed with **3 expected failures**.

The phone helper reran the existing deck UX and dumbbell-only gym scenarios across seven profiles: **14 passed**. I could not reproduce the reported iPhone SE, 320-floor, or Small Android failures, so I added no speculative phone tests. No commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  3 expected fail (3)
   Start at  20:10:17
   Duration  129ms (transform 65%, import 22%, tests 9%, worker 3%)

