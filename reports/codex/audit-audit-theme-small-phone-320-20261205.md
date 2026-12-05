# Codex audit audit-theme-small-phone-320-20261205 (Dec 05 15:13, read only, from s4-run)

1. **MINOR — STILL OPEN:** A long exercise name can disappear while its set is on screen. [usePinFits.ts:18](/Users/rabah/projects/anygym-codex-build2/src/screens/workout/usePinFits.ts:18)

   **Counterexample:** On a 320-pixel-wide phone, open an exercise whose name wraps to two lines, then scroll to its current set. The name is allowed to scroll away, leaving the lifter looking at a set without its exercise name.

   **Fix and test:** Keep a compact exercise name visible alongside the current set at 320 pixels. Add a test with a two-line name at normal and 130% text that checks both the name and current set remain visible together.

   **Existing coverage:** [matrix.spec.ts:200](/Users/rabah/projects/anygym-codex-build2/tests/matrix.spec.ts:200) checks the active workout at 130% text but explicitly excludes the title assertion below 340 pixels.

This was a read-only source and test review. I did not run the app or tests because their tooling can create files, so I cannot rule out other layout problems.