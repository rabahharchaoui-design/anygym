# Codex audit audit-theme-speed-and-memory-20261130b (Nov 30 22:16, read only, from s4-run)

1. **MAJOR — STILL OPEN — [runs.ts:13](/Users/rabah/projects/anygym-codex-build2/src/db/runs.ts:13).** Finding an active run scans every saved run, including its GPS points. The app shell watches this query, so each five-second save of an active run can cause the scan again ([AppShell.tsx:64](/Users/rabah/projects/anygym-codex-build2/src/components/AppShell.tsx:64), [runs.ts:31](/Users/rabah/projects/anygym-codex-build2/src/db/runs.ts:31)).

   **Counterexample:** Save 500 one-hour runs with one point per second, then start another run. Each scan can read 1.8 million historical point tuples just to decide whether a run is active, creating repeated work and memory pressure during the run.

   **Fix:** Store the active run’s ID in a small, separately indexed record, update it transactionally when starting or finishing a run, and fetch only that run. Add a test with hundreds of long finished routes that checks active-run detection and repeated saves do not read those routes.

   **Existing tests:** [runs-4.3.test.ts:30](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/runs-4.3.test.ts:30) covers active-run lookup and recovery correctness. [budgets.spec.ts:33](/Users/rabah/projects/anygym-codex-build2/tests/perf/budgets.spec.ts:33) covers startup and other performance budgets with little or no history; neither tests this case.

   This finding is based on the code path; I did not measure its timing or memory use on an iPhone.