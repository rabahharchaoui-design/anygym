I found three issues in built workout flows. All were reported earlier and are **STILL OPEN** in the current source.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)

   A Log tap marks the row before its IndexedDB journal registration completes. If another app context finishes in that interval, Finish can save the workout without the set; the delayed Log then finds an ended workout.

   **Exact fix:** Register submissions under the same cross-context session lock as Finish, checking the session is active while holding it. Keep the row visibly pending until registration succeeds. If Finish wins, retain the entered values and explicitly report that Log was not accepted. Provide coordination for browsers without Web Locks.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)

   If iOS kills the app after a submission reaches the journal but before the set commits, recovery keeps its values but displays an ordinary unchecked row. The user may believe the earlier tap saved it; the set remains absent unless retried. Finish does separately detect the unresolved submission.

   **Exact fix:** Carry recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after the write commits.

3. **MAJOR — STILL OPEN: An update takeover can block the next workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:100](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:100)

   If a workout starts after an update is applied but before takeover checks activity, the new service worker can remove old cached files while the page defers reloading. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB, but completing the workout can be blocked.

   **Exact fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already occurred, provide a safe reload into the new version with the durable workout restored. Test a start between update application and takeover.

These are source-traced timing scenarios; I did not inject IndexedDB failures or reproduce an iOS termination on a physical phone. I reviewed the Log, Edit, Delete, Undo, Finish, update and recovery paths, but this does not prove every interruption safe. No files were edited.