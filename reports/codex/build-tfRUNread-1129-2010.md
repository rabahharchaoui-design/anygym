STATUS: HANDLED Nov 30: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master.
# Codex tests job tfRUNread on codex-build-tfRUNread-1129-2010 ( 2 files changed, 116 insertions(+))

Added two test files. All three tests reproduce the audit finding and are marked as expected failures.

- [codex-tf-run-read.test.ts](/Users/rabah/projects/anygym-codex-build2/src/hooks/__tests__/codex-tf-run-read.test.ts)
  - **Does not replace the unfinished run or snapshot when recovery read fails and Start is attempted:** `AssertionError: the original unfinished run and its snapshot remain recoverable: expected { row: { …(12) }, …(1) } to deeply equal { row: { …(12) }, …(1) }`. The actual result contained the new empty run and snapshot.
  - **Retries a failed recovery read and restores the original run paused:** `AssertionError: Retry must recover the saved run: expected undefined to be '<saved run id>' // Object.is equality`.
  - `npx vitest run` passed with **2 expected failures**.

- [codex-tf-run-read.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tf-run-read.spec.ts)
  - **Recovery read failure blocks Start until Retry restores the unfinished run:** `Error: Start is unavailable while recovery has failed` followed by `expect(locator).toBeDisabled() failed`, `Expected: disabled`, `Received: enabled`.
  - The unmarked test reproduced that failure on all seven device profiles. The final expected-failure run reported **7 passed**.

The phone test’s later Retry and preservation assertions were not reached because Start is currently enabled. No app code or existing tests were changed, and nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tf-run-read.spec.ts
  7 passed (1.3m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  20:17:28
   Duration  228ms (tests 69%, transform 16%, import 14%, worker 1%)

