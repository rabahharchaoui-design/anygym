# Codex audit audit-theme-gps-and-runs-20261205 (Dec 05 15:21, read only, from s4-run)

1. **MINOR — STILL OPEN — [src/lib/gps/pace.ts:48](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/pace.ts:48).** Current pace can include a phone speed reading older than the specified five-second window. For example, if the phone reports 2 m/s and then 4 m/s ten seconds later, the code keeps both readings and displays a pace based on 3 m/s. The runner sees about **5:33 per km**, although the only speed reading in the last five seconds is 4 m/s, or **4:10 per km**.

   **Fix:** Remove speed samples older than five seconds even when fewer than two remain. When there are too few recent readings to calculate a trusted speed pace, use the existing distance-window fallback. Add a test with readings ten seconds apart and different speeds.

   **Existing coverage:** The [resume pace tests](/Users/rabah/projects/anygym-codex-build2/src/lib/run/__tests__/resumePace-r1.test.ts:23) cover clearing pace on pause and restoring it with regular readings; they do not cover widely spaced speed readings.

This was a read-only source audit. I did not run tests or reproduce the case on a phone because the request prohibited file changes.