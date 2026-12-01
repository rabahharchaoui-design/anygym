# Codex audit audit-theme-touch-targets-and-gestures-20261201 (Dec 01 04:07, read only, from s4-run)

1. **MINOR — STILL OPEN — Swipe down cannot close the full-screen demo with Reduce Motion on.** [DemoViewer.tsx:66](/Users/rabah/projects/anygym-codex-build2/src/components/exercise/DemoViewer.tsx:66) disables dragging entirely when Reduce Motion is enabled. Open an exercise’s full-screen demo on an iPhone with Reduce Motion on, then swipe down on the photo: the viewer stays open. Tapping the photo or Close still works.

   **Fix:** Keep swipe recognition enabled with Reduce Motion, but close without the drag animation. Add an iPhone WebKit touch test that enables reduced motion, swipes down on the photo, and checks that the viewer closes. **Existing coverage:** [exercise-sheet-2.3.spec.ts:120](/Users/rabah/projects/anygym-codex-build2/tests/exercise-sheet-2.3.spec.ts:120) checks the still photo under reduced motion; [the same test file](/Users/rabah/projects/anygym-codex-build2/tests/exercise-sheet-2.3.spec.ts:67) checks the Close button, but neither checks this swipe.

This finding is from source and test inspection; I did not run the app or tests.