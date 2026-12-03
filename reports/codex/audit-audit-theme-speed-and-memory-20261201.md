# Codex audit audit-theme-speed-and-memory-20261201 (Dec 01 03:56, read only, from s4-run)

1. **MAJOR — STILL OPEN — [runs.ts:13](/Users/rabah/projects/anygym-codex-build2/src/db/runs.ts:13).** Checking for an active run reads every saved run, including its full GPS route, before filtering out finished runs. The app shell watches this query at [AppShell.tsx:64](/Users/rabah/projects/anygym-codex-build2/src/components/AppShell.tsx:64), so saving an active run can trigger the scan again.

   **Counterexample:** Save 500 one-hour runs with one point per second, then start another run. Each active-run check reads through an archive containing 1.8 million point tuples, even though it needs only the unfinished run. Autosaves occur every five seconds. This creates avoidable database work and memory pressure during the run.

   **Fix:** Store the active run’s ID in a small, transactionally maintained record and retrieve that run directly. Clear the ID when the run ends or is discarded; include a migration or recovery path for an existing unfinished run. Add a test with hundreds of long finished routes that verifies active-run checks and autosaves do not read their route payloads.

   **Existing tests:** [runs-4.3.test.ts:30](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/runs-4.3.test.ts:30) covers active-run lookup and recovery behavior. The [performance budget tests](/Users/rabah/projects/anygym-codex-build2/tests/perf/budgets.spec.ts:1) do not cover a large run archive or repeated active-run checks.

This finding is source-traced; I did not measure it on an iPhone or run tests that could write artifacts.