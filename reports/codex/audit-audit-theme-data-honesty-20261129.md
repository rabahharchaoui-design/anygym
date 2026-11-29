# Codex audit audit-theme-data-honesty-20261129 (Nov 29 13:23, read only, from s4-run)

1. **MINOR — STILL OPEN: A fastest-run record can be slower than the best effort in the recorded route.** [efforts.ts:96](/Users/rabah/projects/anygym-codex-build2/src/lib/run/efforts.ts:96)

   The calculation tries starting an effort only at a saved GPS point. The fastest 5 km can start *between* two points, so the records screen and finish celebration can show a slower time or miss a new record.

   **Counterexample:** A continuous straight route has a point at 0 m, then 5 m at 2 m/s, then 4,997 m at 5 m/s, then 5 m at 1 m/s. Include points throughout the fast section at intervals of at most 10 seconds. The fastest 5 km starts at 2 m and ends at 5,002 m: about **1,000.9 seconds**. The current code starts at 0 m instead and reports about **1,001.5 seconds**.

   **Fix:** Consider windows ending at each saved point as well as windows starting at one, interpolating the opposite boundary in both cases. Add the route above as a test and assert the approximately 1,000.9-second result. The existing [best-effort tests](/Users/rabah/projects/anygym-codex-build2/src/lib/run/__tests__/finish-4.6.test.ts:45) cover steady speeds, a faster stretch and GPS gaps, but not a fastest effort that starts between points.

This was a read-only source review; I did not run the app or tests. I excluded findings already listed in the recent bug-hunt reports.