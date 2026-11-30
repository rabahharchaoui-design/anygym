# Codex audit audit-theme-navigation-and-back-20261130b (Nov 30 22:18, read only, from s4-run)

1. **MINOR — STILL OPEN: Edge-swipe Back is missing when editing one answer from You.** [IntakeScreen.tsx:320](/Users/rabah/projects/anygym-codex-build2/src/screens/intake/IntakeScreen.tsx:320)

   After completing intake, open **You → Focus areas**, then swipe from the left edge. Nothing happens, although the Back button returns to You. Tap Continue to reach **Your plan** and the edge swipe is missing there too, although its Back button returns to Focus areas. The same applies to Schedule. The single-answer flow sets `previous` to `null`, so it never renders the swipe control.

   **Fix:** Render an edge swipe for both stages of the single-answer flow, calling the same `back('none')` action as the button. Show You underneath the question and the question underneath the plan reveal. Add tests for both Focus areas and Schedule, covering the question and reveal.

   **Existing coverage:** [verify-3.6f.spec.ts:206](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.6f.spec.ts:206) checks the Back buttons in these flows. [intake-3.3.spec.ts:1051](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:1051) checks an edge swipe in the full intake, but not the single-answer flow.

This finding is based on read-only source review. I did not run tests, since their output would create files.