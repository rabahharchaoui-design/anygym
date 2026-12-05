# Codex audit audit-theme-touch-targets-and-gestures-20261205 (Dec 05 15:30, read only, from s4-run)

1. **MINOR — STILL OPEN — [EdgeSwipe.module.css:1](/Users/rabah/projects/anygym-codex-build2/src/ui/EdgeSwipe.module.css:1), [EdgeSwipe.tsx:61](/Users/rabah/projects/anygym-codex-build2/src/ui/EdgeSwipe.tsx:61).** On a scrollable pushed screen, such as a plan’s detail page, start a vertical scroll within the leftmost 20 points. The page does not scroll because the overlaid strip takes the touch and disables native touch actions. A quick vertical swipe with little horizontal movement can also be treated as a tap and click whatever is under the finger at release.

   **Fix:** Make the back gesture distinguish horizontal movement from vertical movement and allow vertical gestures to reach the page scroller. Only pass through a tap when movement is small on both axes. Add an iPhone WebKit touch test that scrolls vertically from the strip, confirms the page moves without activating a control, and still verifies a horizontal back swipe.

   **Existing coverage:** [premium-1.7e.spec.ts:71](/Users/rabah/projects/anygym-codex-build2/tests/premium-1.7e.spec.ts:71) covers horizontal completion and cancellation; [line 93](/Users/rabah/projects/anygym-codex-build2/tests/premium-1.7e.spec.ts:93) covers a tap through the strip. Neither covers a vertical touch gesture there.

Tests were not run because the requested audit was read-only.