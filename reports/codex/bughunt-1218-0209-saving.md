The source audit found three **MAJOR** issues in completed workout flows. All appeared in earlier reports and are **STILL OPEN** at the current source revision.

1. **MAJOR — STILL OPEN: Finish can omit a Log submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)

   A Log tap marks the draft before its IndexedDB journal registration completes. If another app context finishes in that interval, Finish can save without the set; the delayed Log then finds the workout ended.

   **Exact fix:** Register each submission under the same cross-context session lock as Finish, checking the workout is active while holding it. Keep the row visibly pending until registration succeeds. If Finish wins, preserve the entered values and tell the user the Log was not accepted. The lock must also coordinate contexts where Web Locks is unavailable.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)

   If iOS kills the app after a submission reaches the journal but before its set commits, recovery keeps the values but displays an ordinary unchecked row. The user may believe the earlier tap saved it; the set is absent unless retried. Finish separately detects the unresolved submission.

   **Exact fix:** Carry the recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after its write commits.

3. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:106](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:106)

   If a workout starts after an update is applied but before the takeover callback checks activity, the new service worker can remove old cached files while the page defers its reload. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB, but normal completion can be blocked.

   **Exact fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already occurred, provide a safe reload into the new version with durable workout state restored. Test a start between update application and takeover.

I traced Log, Edit, Delete, Undo, Finish, update and recovery paths, including failed-write handling. These timing cases are based on source inspection; I did not inject IndexedDB failures or reproduce an iOS kill on a physical phone. The audit cannot establish that every interruption is safe. No files were edited.