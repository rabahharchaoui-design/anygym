# Codex audit audit-theme-plans-and-schedule-20261130b (Nov 30 22:37, read only, from s4-run)

1. **MAJOR — STILL OPEN — [carry.ts:48](/Users/rabah/projects/anygym-codex-build2/src/lib/plan/carry.ts:48), [carry.ts:56](/Users/rabah/projects/anygym-codex-build2/src/lib/plan/carry.ts:56).** Rebuilding “Your plan” can put an already-advanced day back into the current rotation. Reproduce with a flexible three-day plan: finish 70% of Day 1, so the app moves on to Day 2, then change a plan answer that rebuilds the plan without changing its day count. Day 1 has a partial mark rather than a done mark, so the rebuild adds it back to the pending queue. After Days 2 and 3, Day 1 comes up again before the rotation ends.

   **Fix:** Carry the old pending queue as the record of days still to do, and append only days newly added by the rebuild. Keep partial marks independently of whether a day remains pending. Add a test for a 60–99% finish followed by a same-size rebuild, asserting that Day 1 stays out of the queue.

   **Existing coverage:** [schedule-3.6f.test.ts:115](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/schedule-3.6f.test.ts:115) covers advancing a partially completed day, and [carry.test.ts:9](/Users/rabah/projects/anygym-codex-build2/src/lib/plan/__tests__/carry.test.ts:9) covers carrying a queue, but neither combines those cases.

This was a read-only source audit. I did not run tests because the test tooling can write files.