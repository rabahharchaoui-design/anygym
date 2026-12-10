# Codex audit audit-theme-gps-and-runs-20261207 (Dec 10 18:05, read only, from s4-run)

1. **MINOR — STILL OPEN — [summary.ts:12](/Users/rabah/projects/anygym-codex-build2/src/lib/run/summary.ts:12), [snapshot.ts:34](/Users/rabah/projects/anygym-codex-build2/src/lib/run/snapshot.ts:34).** Finished runs never receive a city or country. For example, finish a GPS-tracked run in Tempe, then one in Austin: neither gets a city stamp, and the heatmap shows “All runs” instead of the current city.

   **Fix:** At finish, look up the nearest city from the offline list, save its city and country when it is within 30 km, and use “Somewhere new” otherwise. Add tests for both a known city and a location more than 30 km from the list.

   **Existing coverage:** [finish-4.6.test.ts:150](/Users/rabah/projects/anygym-codex-build2/src/lib/run/__tests__/finish-4.6.test.ts:150) checks stamps using runs with cities supplied by the test; it does not check assigning a city to a finished run.

This was a read-only source audit. I did not run tests or reproduce the flow on a phone; the project’s test wrappers write logs.