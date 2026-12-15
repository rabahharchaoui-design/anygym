# Codex audit audit-theme-small-phone-320-20261214 (Dec 14 19:02, read only, from s4-run)

1. **MINOR — STILL OPEN — [Quick.module.css:95](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/Quick.module.css:95).** At 320 pixels wide, open Quick workout and choose a target such as Push. The workout’s muscle map is hidden throughout the curate deck, so the user cannot see the muscles covered by the proposed workout. The map is rendered in the header but CSS removes it below 360 pixels.

   **Fix:** Keep the map visible at 320 pixels, moving it to another row or giving the header more room if needed. Add a 320-pixel test that opens a target deck and checks that the map is visible and reflects the workout’s muscles.

   **Existing coverage:** [quick-motion-q6.spec.ts:135](/Users/rabah/projects/anygym-codex-build2/tests/quick-motion-q6.spec.ts:135) checks the map’s contents and appearance on iPhone SE and iPhone 15, but skips the 320-pixel project.

This was a read-only source review. I did not run the app or tests because the project’s test setup writes output files, so the layout has not been visually verified.