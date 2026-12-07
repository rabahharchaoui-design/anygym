# Codex audit audit-screen-plans-20261207 (Dec 07 09:51, read only, from s4-run)

1. **MAJOR — STILL OPEN — [PlansScreen.tsx:29](/Users/rabah/projects/anygym-codex-build2/src/screens/plans/PlansScreen.tsx:29)**  
   If the saved-plan registry fails to load a generated plan, the active plan ID can still be present in the database, but `planById` returns nothing. The Plan tab then says “Pick one” and omits “Your plan,” even though the saved plan still exists.  
   **Fix:** Subscribe to the registry status, show a load error with a retry action when the active plan cannot be resolved, and refresh the view after a successful retry. Add a test that fails the registry read for an active generated plan, then retries and verifies that the plan reappears.

2. **MINOR — STILL OPEN — [PlansScreen.tsx:40](/Users/rabah/projects/anygym-codex-build2/src/screens/plans/PlansScreen.tsx:40)**  
   A failed active-plan read sets `ready` to true, so the screen says “Pick one” even when it does not know whether a plan is active. A failed schedule read also silently removes the week rows, with no way to retry from this screen.  
   **Fix:** Check the plan and schedule read errors separately, show a plain error and retry action, and only show the no-plan message after a successful empty read. Add tests that inject each read failure and verify recovery.

3. **MINOR — STILL OPEN — [PlanViewer.tsx:33](/Users/rabah/projects/anygym-codex-build2/src/screens/plans/PlanViewer.tsx:33)**  
   A direct link such as `#/plans/five-day-split~coach-rest` opens the tuned plan, but **See original** removes the query string rather than the tuned ID in the path. The fallback on line 33 immediately reads the same tip from the path, so the button does nothing. Undoing the last tip has the same problem.  
   **Fix:** Normalize tuned IDs in the path to the base-plan path, or represent an explicitly empty selection so it overrides the path. Add a test opening a tuned-ID URL and checking both See original and Undo.

I did not run the existing tests because their runners and project wrappers can write cache, logs, or test artifacts, and the request prohibited creating or changing files. The layout review was based on code and existing test coverage; I did not verify rendering at either requested width.