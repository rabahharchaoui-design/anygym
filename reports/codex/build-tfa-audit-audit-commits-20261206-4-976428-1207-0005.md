STATUS: HANDLED by Claude Dec 8: APPROVED tests only, merged into s4-run Dec 8
# Codex tests job tfa-audit-audit-commits-20261206-4-976428 on codex-build-tfa-audit-audit-commits-20261206-4-976428-1207-0005 ( 1 file changed, 49 insertions(+))

Added [codex-tfa-finish-and-undo-order.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-finish-and-undo-order.test.ts) with two named expected failures:

- **Finding 1:** Finish should refuse a submitted 73 lb draft when the saved set with the same ID contains 53 lb. Today it fails with: `promise resolved "{ saved: true, sets: 1 }" instead of rejecting`.
- **Finding 2:** A failed set retried between deleting an earlier set and undoing that deletion should retain unique orders and tap order. Today it fails with: `expected 2 to be 3` for the number of unique orders.

`npx vitest run` reports **2 expected failures**. No phone tests were added, and no commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  00:08:38
   Duration  2.40s (transform 65%, import 28%, tests 7%)

