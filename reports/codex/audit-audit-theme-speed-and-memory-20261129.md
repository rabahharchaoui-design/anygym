# Codex audit audit-theme-speed-and-memory-20261129 (Nov 29 13:28, read only, from s4-run)

1. **MAJOR — STILL OPEN: Run records get slower as run history grows.** [efforts.ts:30](/Users/rabah/projects/anygym-codex-build2/src/lib/run/efforts.ts:30), [efforts.ts:100](/Users/rabah/projects/anygym-codex-build2/src/lib/run/efforts.ts:100), [RunRecords.tsx:27](/Users/rabah/projects/anygym-codex-build2/src/screens/history/RunRecords.tsx:27)

   **Counterexample:** Save 100 continuous two-hour runs with a GPS point each second, then open History → Run records and heatmap. The screen calculates records for every run on the main thread. For each distance, it repeatedly copies the growing list of points, then searches the same stretch again for each starting point. The same record calculation also runs when viewing a saved run’s details. This creates increasing delays and temporary memory use as routes and history grow.

   **Exact fix:** Append samples to the local array instead of copying it; use the already advancing end index for interpolation instead of scanning again in `coverSec`. Build each run’s timed segments once and reuse them across record distances. Cache per-run results so opening the records screen does not recalculate unchanged runs.

   **Existing tests:** [finish-4.6.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/run/__tests__/finish-4.6.test.ts:48) checks record accuracy and gaps; [budgets.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/perf/budgets.spec.ts:1) checks startup, tab switching, set checks and workout finish, but not records with long run history. Add a performance test with long continuous routes and a realistic multi-run history, alongside the existing accuracy checks.

   This is a source-level finding; I did not measure the delay on an iPhone.