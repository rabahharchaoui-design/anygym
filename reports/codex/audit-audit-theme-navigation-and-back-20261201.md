# Codex audit audit-theme-navigation-and-back-20261201 (Dec 01 03:57, read only, from s4-run)

1. **MINOR — STILL OPEN: Leaving a weight picker for Settings leaves a dead Back step.** [DumbbellWheel.tsx:66](/Users/rabah/projects/anygym-codex-build2/src/components/load/DumbbellWheel.tsx:66), [sheetHistory.ts:107](/Users/rabah/projects/anygym-codex-build2/src/ui/sheetHistory.ts:107)

   Start a workout at a gym with no dumbbell range, open the weight picker for a dumbbell exercise, and tap **Set them in Settings**. Press browser or Android Back: the workout returns with the picker closed. Press Back again: the URL is the same workout URL, so it takes an extra press to leave that screen.

   **Fix:** Close and consume the picker’s history entry before navigating to Settings, then navigate after the close has settled. Add a test for this journey that checks the first Back returns to the workout and the next Back does not stop on a duplicate workout entry.

   **Existing coverage:** [sheetHistory.test.ts:112](/Users/rabah/projects/anygym-codex-build2/src/ui/__tests__/sheetHistory.test.ts:112) explicitly checks that navigating away from an open sheet leaves its entry in history, but does not test the user’s return journey.

This is a read-only source finding; I did not run the tests or reproduce it on a device.