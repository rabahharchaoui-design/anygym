I found three issues in completed workout flows. All were reported earlier and are **STILL OPEN** in this checkout.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the row before its IndexedDB journal registration completes. If another tab or app context finishes the workout in that interval, Finish can see neither the submission nor its journal entry and save without the set. The delayed Log then finds an ended workout.  
   **Exact fix:** Register each submission under the same cross-context session lock as Finish, checking that the workout is active while holding it. Keep the row visibly pending until registration succeeds. If Finish wins, retain the entered values and tell the user the Log was not accepted. Provide equivalent cross-context coordination where Web Locks is unavailable.

2. **MAJOR — STILL OPEN: A Log interrupted by an iOS kill returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app is killed after a submission reaches the journal but before the set commits, recovery retains the values but displays an ordinary unchecked row. The user can believe the earlier tap saved the set; it remains absent unless retried. Finish separately detects the unresolved submission.  
   **Exact fix:** Carry recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   A workout can start after an update is applied but before takeover checks activity. The new service worker can remove old cached files while the page defers reloading; a later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB, but the user can be blocked from completing the workout.  
   **Exact fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already occurred, provide a safe reload into the new version after ensuring activity state is durable and recoverable. Add an integration test that starts a workout between application and takeover.

These are source-traced timing scenarios. I did not inject IndexedDB failures or reproduce an iOS kill on a physical phone, so this review does not establish that every interruption is safe. I made no edits; I also did not run the status script because it writes a log.