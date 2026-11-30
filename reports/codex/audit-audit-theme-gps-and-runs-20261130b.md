# Codex audit audit-theme-gps-and-runs-20261130b (Nov 30 22:14, read only, from s4-run)

1. **MINOR — STILL OPEN: Current pace can include an old speed reading.** [pace.ts:48](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/pace.ts:48)

   **Counterexample:** If the phone reports a speed of 2 m/s, then its next accepted fix arrives 14 seconds later at 4 m/s, the app keeps both readings and displays their average: 3 m/s, or about 5:33 per kilometer. Only the 4 m/s reading falls within the specified five-second window; it corresponds to about 4:10 per kilometer.

   **Fix:** Remove readings older than five seconds even when that leaves fewer than two. If there are too few fresh speed readings, use the existing distance-window fallback or show `--`. Add a test with two accepted fixes 14 seconds apart and different speeds.

   **Existing tests:** The pace tests cover a change of speed, and the resume tests cover clearing old readings after a pause. They do not cover two speed readings more than five seconds apart within a continuous track.

This was a read-only source review. I did not run the tests or reproduce the scenario on a physical phone.