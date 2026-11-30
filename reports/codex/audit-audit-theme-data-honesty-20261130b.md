# Codex audit audit-theme-data-honesty-20261130b (Nov 30 22:10, read only, from s4-run)

1. **MINOR — STILL OPEN — An untimed distance can make a split look faster than it was.** [tracker.ts:273](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/tracker.ts:273), [summary.ts:67](/Users/rabah/projects/anygym-codex-build2/src/lib/run/summary.ts:67). With auto-pause on, stop during a kilometer and then resume. The tracker adds the distance from the stop to the first resumed GPS point without knowing how long that distance took. The summary still shows the resulting time as a complete kilometer, and it can mark it “Best.” For example, 988 timed meters at 3 m/s plus 12 untimed meters displays about 5:29 for the kilometer, although the time for all 1,000 meters is unknown.

   **Fix and test:** Preserve a flag for splits containing untimed distance, omit their full-split time and exclude them from “Best,” with a label that distinguishes this from a GPS gap. Add a run-summary test with the 988 m + 12 m case and a second fully timed split.

   **Existing coverage:** [splits-pace.test.ts:185](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/__tests__/splits-pace.test.ts:185) verifies that the untimed distance is excluded from pace; [live-4.3.test.ts:243](/Users/rabah/projects/anygym-codex-build2/src/lib/run/__tests__/live-4.3.test.ts:243) currently expects the incomplete split time to be shown.

This was a read-only source audit. I did not run the tests or reproduce the flow on a phone, and I cannot claim every path in the app was exhaustively verified.