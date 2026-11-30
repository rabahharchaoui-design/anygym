# Codex audit audit-theme-gps-and-runs-20261130 (Nov 30 01:29, read only, from s4-run)

1. **MAJOR — STILL OPEN: A GPS gap adds time to the run.** [tracker.ts:226](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/tracker.ts:226)

   **Counterexample:** During a run, GPS stops reporting for 60 seconds and then returns. The tracker adds the first 15 seconds of that gap to moving time. The saved run and its time-based goal therefore include time when the app could not tell whether the runner was moving. SPEC §12.2 says time in a GPS gap is not counted as moving time.

   **Fix:** When a gap is confirmed, exclude the entire interval since the last trusted fix from moving time, including the 15 seconds provisionally shown on the live clock. Update the live display and summary explanation to distinguish provisional time from confirmed moving time.

   **Existing tests:** [tracker.test.ts:210](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/__tests__/tracker.test.ts:210) covers a gap but currently expects the extra time. Change that expectation and add a live-to-finish test that loses GPS for 60 seconds, restores it, and verifies that neither the saved moving time nor a time goal includes the gap.

This was a read-only source review. I did not run tests or reproduce the scenario on a physical iPhone.