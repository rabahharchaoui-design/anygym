# Codex audit audit-theme-touch-targets-and-gestures-20261130b (Nov 30 22:29, read only, from s4-run)

1. **MINOR — STILL OPEN — Swipe down does not close the demo viewer with Reduce Motion enabled.** [DemoViewer.tsx:66](/Users/rabah/projects/anygym-codex-build2/src/components/exercise/DemoViewer.tsx:66)

   Turn on Reduce Motion, open a workout exercise’s full-screen demo, and swipe down on the photo. The viewer stays open because reduced motion disables dragging. Tapping the photo or Close still dismisses it.

   **Fix:** Keep the swipe gesture enabled with Reduce Motion, but dismiss without moving the photo. Add a touch test that enables reduced motion, swipes down on the photo, and checks that the viewer closes.

   **Existing coverage:** [exercise-sheet-2.3.spec.ts:67](/Users/rabah/projects/anygym-codex-build2/tests/exercise-sheet-2.3.spec.ts:67) checks the Close button; it does not check swipe dismissal with reduced motion.