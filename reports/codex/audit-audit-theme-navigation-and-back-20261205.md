# Codex audit audit-theme-navigation-and-back-20261205 (Dec 05 15:26, read only, from s4-run)

1. **MAJOR — STILL OPEN — [AppShell.tsx:19](/Users/rabah/projects/anygym-codex-build2/src/components/AppShell.tsx:19), [BuilderScreen.tsx:39](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/builder/BuilderScreen.tsx:39).** Open Quick workout → **Pick exercises myself**, choose a duration, and add an exercise. Swipe back from the left edge: the app returns to Today and discards the builder selection. The on-screen Back button returns to the duration step and keeps the selection. Browser or Android Back also leaves the builder because its steps do not have history entries.

   **Fix and test:** Make the builder’s edge swipe and browser Back follow the same steps as its Back buttons: deck → duration → Quick choices → Today. Preserve added exercises when returning from the deck to duration. Add a test that adds an exercise, uses each Back method, and verifies the selection is still present when the deck reopens.

   **Existing coverage:** [quick-q8.spec.ts:76](/Users/rabah/projects/anygym-codex-build2/tests/quick-q8.spec.ts:76) checks the on-screen Back button and retained selection, but not edge swipe or browser Back.

This finding is based on source review; I did not run the app or tests. No files were changed.