# Codex audit audit-theme-reduce-motion-20261207 (Dec 10 18:00, read only, from s4-run)

1. **MAJOR — STILL OPEN — Back swipe moves both screens with Reduce Motion on.** [EdgeSwipe.tsx:68](/Users/rabah/projects/anygym-codex-build2/src/ui/EdgeSwipe.tsx:68)  
   Turn on Reduce Motion, open a pushed screen such as a plan detail, and slowly swipe right from the left edge. The current screen follows the finger and the previous screen moves underneath it. The preference is checked only after release.  
   **Fix and test:** Keep recognizing the gesture, but leave both screens stationary during the drag and use a short fade when it completes. Add a WebKit test that checks their transforms during both a completed and a cancelled swipe. **Existing coverage:** [premium-1.7e.spec.ts:71](/Users/rabah/projects/anygym-codex-build2/tests/premium-1.7e.spec.ts:71) checks swipe completion and cancellation without checking Reduce Motion during the drag.

2. **MINOR — STILL OPEN — Import review scrolls smoothly with Reduce Motion on.** [ImportReview.tsx:109](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/ImportReview.tsx:109)  
   With Reduce Motion on, import history with an unanswered exercise below the visible area and tap **Answer questions**. The page smoothly scrolls to it behind the question sheet.  
   **Fix and test:** Use immediate scrolling when `prefersReducedMotion()` is true. Add a test with an offscreen unanswered exercise that checks the requested scroll behavior. **Existing coverage:** [import.spec.ts:52](/Users/rabah/projects/anygym-codex-build2/tests/import.spec.ts:52) covers the question flow, but not reduced-motion scrolling.

3. **MINOR — STILL OPEN — The Quick builder’s time meter grows and shrinks with Reduce Motion on.** [Builder.module.css:105](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/builder/Builder.module.css:105)  
   Turn on Reduce Motion, open **Quick → Pick exercises myself**, choose a duration and add an exercise. The meter fill animates horizontally; Undo animates it back.  
   **Fix and test:** Disable the fill’s transform transition under `prefers-reduced-motion: reduce`. Extend the reduced-motion builder test to add and undo an exercise and assert that the fill has no transform transition. **Existing coverage:** [quick-q8.spec.ts:237](/Users/rabah/projects/anygym-codex-build2/tests/quick-q8.spec.ts:237) checks the deck’s reduced-motion flow and meter value, but not the fill animation.

These findings are from source and test inspection. I did not run the app or tests, and no files were changed.