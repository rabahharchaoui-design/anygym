I found three **MAJOR** issues in completed workout flows. All were reported previously and are **STILL OPEN** in the current source.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)

   A Log tap marks the draft before its IndexedDB journal registration completes. If another tab or app context finishes the workout in that interval, Finish can see neither the journal entry nor the durable draft and save without the set. The delayed Log then encounters an ended workout.

   **Exact fix:** Register submissions under the same cross-context session lock as Finish, checking that the workout is active while holding it. Keep the row visibly pending until registration succeeds. If Finish wins, preserve the entered values and tell the user the Log was not accepted. The lock must coordinate contexts on browsers without Web Locks too.

2. **MAJOR — STILL OPEN: A Log interrupted by iOS returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)

   If iOS kills the app after a submission reaches the journal but before the set commits, recovery retains the values but displays an ordinary unchecked row. The user may believe the earlier tap saved it; the set remains absent unless retried. Finish separately detects the unresolved submission.

   **Exact fix:** Carry recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: An update takeover can block the next workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)

   If a workout starts after an update is applied but before the takeover callback checks activity, the new service worker can remove old cached files while the page defers its reload. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB, but the user can be blocked from completing the workout.

   **Exact fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already occurred, provide a safe reload into the new version with durable activity state restored. Test a start between update application and takeover.

This was a read-only source audit of Log, Edit, Delete, Undo, Finish, updates, restart recovery and failed-write handling. The timing cases are source-traced; I did not inject IndexedDB failures or reproduce an iOS kill on a physical phone, so this does not establish that every interruption is safe. No files were edited.