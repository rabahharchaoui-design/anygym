# Codex audit audit-theme-gps-and-runs-20261201 (Dec 01 03:55, read only, from s4-run)

1. **MINOR — STILL OPEN — [src/lib/gps/pace.ts:48](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/pace.ts:48).** Current pace can include a speed reading older than five seconds. For example, if the phone reports 2 m/s and then reports 4 m/s ten seconds later, the app keeps both readings and displays their average, 3 m/s—about **5:33 per km**. The older reading is outside the specified five-second window, and it makes the displayed pace lag behind the runner’s change in speed.

   **Fix and test:** Remove every speed sample older than five seconds. If fewer than two recent readings remain, use the existing distance-based fallback or show `--` until there is enough data. Add a test with readings ten seconds apart that verifies the old speed cannot affect current pace.

   **Existing coverage:** [splits-pace.test.ts:99](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/__tests__/splits-pace.test.ts:99) tests the distance-based pace window; [tracker.test.ts:329](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/__tests__/tracker.test.ts:329) tests a slowdown without phone speed readings. Neither covers sparse phone-speed readings.

This was a read-only source audit. I did not run tests or reproduce the scenario on a phone.