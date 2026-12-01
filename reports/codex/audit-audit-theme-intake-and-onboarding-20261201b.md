# Codex audit audit-theme-intake-and-onboarding-20261201b (Dec 01 22:27, read only, from s4-run)

1. **MINOR — STILL OPEN — [ExerciseDeckStep.tsx:43](/Users/rabah/projects/anygym-codex-build2/src/screens/intake/ExerciseDeckStep.tsx:43).** On the exercise preferences screen, quickly double-tap **Never** on one card. The button has no tap guard, so both taps can be accepted as the deck advances: a second exercise can be marked Never without the user intending to reject it. That preference can exclude it from the generated plan.

   **Fix:** Accept only one decision until the next card has settled. Add a UI test that double-taps Never and verifies that only the first card’s exercise enters the Never list and the next card remains available.

   **Existing coverage:** [curate-3.5f.spec.ts:451](/Users/rabah/projects/anygym-codex-build2/tests/curate-3.5f.spec.ts:451) checks individual card decisions. [verify-3.5f.spec.ts:86](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.5f.spec.ts:86) double-clicks Love, but checks only that the first exercise appears once; it does not assert that a second card was left untouched.

This was a read-only source review. I did not run tests because the repository’s prescribed test wrappers write files.