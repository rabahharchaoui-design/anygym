STATUS: HANDLED Dec 3: reviewed by Claude, REJECTED: pins restore of a 'circuit' deck key that Q3a1 retired; session-storage deck of a build that never shipped, no defined target row to map it to; needs G, not a test.
# Codex tests job tfa-audit-audit-commits-20261202-3-314459 on codex-build-tfa-audit-audit-commits-20261202-3-314459-1203-0002 ( 1 file changed, 48 insertions(+))

Added [codex-tfa-legacy-quick-deck.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-legacy-quick-deck.test.ts) for finding 1, the report’s only MAJOR finding. It simulates a fresh mount with a saved legacy `circuit` deck containing a swap and a later card position. A control confirms that a current row key restores through the same test harness.

With the expected-failure marker temporarily removed, the legacy-key test failed with:

> The saved deck, including the swap and position, is restored: expected `vi.fn()` to be called. Number of calls: 0.

After marking it `it.fails`, `npx vitest run` reported **1 passed and 1 expected failure**.

The phone-test helper returned no assertion details on three attempts, and its last-run record did not identify any executed tests. The reproduction is therefore at the hook level; a phone reload remains unverified. No commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  1 passed | 1 expected fail (2)
   Start at  00:12:28
   Duration  269ms (transform 76%, import 21%, tests 2%, worker 1%)

