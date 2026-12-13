# Codex audit audit-theme-small-phone-320-20261212 (Dec 12 19:01, read only, from s4-run)

1. **MAJOR — STILL OPEN:** [usePinFits.ts:18](/Users/rabah/projects/anygym-codex-build2/src/screens/workout/usePinFits.ts:18). At 320 × 568, open an exercise with a long name, such as “Barbell Straight Leg Romanian Deadlift,” then scroll to its current set. When the name wraps to more than one line, the code lets it scroll away, leaving the set visible without the exercise name. The spec requires the name and current set together during a workout.

   **Fix:** Keep a compact exercise name visible alongside the current set at 320px. Add a test with a long, wrapping name at normal and 130% text that checks both remain visible together.

   **Existing coverage:** [matrix.spec.ts:191](/Users/rabah/projects/anygym-codex-build2/tests/matrix.spec.ts:191) checks the current row at 130% text, but explicitly excludes the title assertion below 340px.

This was a read-only source and test review. I did not run the app or tests, so the finding has not been visually verified on a device, and other 320px layout problems may remain.