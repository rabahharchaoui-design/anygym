# Codex audit audit-theme-empty-and-error-states-20261205 (Dec 05 03:27, read only, from s4-run)

1. **MAJOR — STILL OPEN — Replace can offer an exercise the user hid.** [SwapSheet.tsx:67](/Users/rabah/projects/anygym-codex-build2/src/screens/workout/SwapSheet.tsx:67)

   **Counterexample:** Hide an exercise, then open **Replace** during a workout while the saved preferences read is delayed or fails. The sheet initially uses an empty preferences object and displays replacement choices immediately. If the read fails, it silently keeps those choices, including the hidden exercise.

   **Fix and test:** Wait for the preferences read before showing selectable replacements. On failure, show an error with **Try again**. Add a test that delays and then rejects the read with a hidden exercise among the candidates; verify it cannot be selected, then retry and verify it stays excluded.

   **Existing coverage:** [curate-3.5f.test.ts:27](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/curate-3.5f.test.ts:27) checks successful retrieval of saved dislikes; it does not cover a delayed or failed read in Replace.

This finding is based on source review; I did not run tests or inject the failure. No files were changed.