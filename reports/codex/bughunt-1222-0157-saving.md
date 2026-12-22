I found three issues in completed workout flows. All were reported previously and are **STILL OPEN** in the current source.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)

   A Log tap marks the row before its submitted state reaches the IndexedDB mirror or journal. If another tab or app context finishes the workout in that interval, Finish can see neither record and save without the set. The delayed Log then encounters an ended workout.

   **Exact fix:** Register the submission while holding the same cross-context session lock as Finish, and verify the session is active under that lock. Keep the row visibly pending until registration succeeds. If Finish wins, retain the entered values and tell the user the Log was not accepted. Provide coordination for browsers without Web Locks as well.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)

   If iOS kills the app after a submission reaches the journal but before the set commits, recovery preserves its values but displays an ordinary unchecked row. The user can reasonably believe the earlier tap saved it; the set remains absent unless retried. Finish does separately detect the unresolved submission.

   **Exact fix:** Carry the recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload, and clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)

   If a workout starts after an update is applied but before takeover checks for activity, the new service worker can remove old cached files while the page defers reloading. A subsequently requested lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB, but the user can be blocked from completing the workout.

   **Exact fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already occurred, offer a safe reload into the new version after ensuring activity state is durable and recoverable. Test a start between update application and takeover.

This was a read-only source audit of Log, Edit, Delete, Undo, Finish, update, restart and failed-write paths. The timing cases above are source-traced; I did not inject IndexedDB failures or reproduce an iOS kill on a physical phone. The review therefore does not establish that every interruption is safe. No files were edited.