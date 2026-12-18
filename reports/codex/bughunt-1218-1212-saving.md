I found three **MAJOR** issues in completed workout flows. All were reported earlier and are **STILL OPEN** in checkout `33003c98`.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the draft before its IndexedDB journal registration completes. If another app context finishes the workout in that interval, Finish can save it without the set. The delayed Log then finds the workout has ended.  
   **Exact fix:** Register each submission under the same cross-context session lock as Finish, checking that the workout is active while holding it. Keep the row pending until registration succeeds. If Finish wins, retain the entered values and tell the user the Log was not accepted. The lock must also coordinate contexts when Web Locks is unavailable.

2. **MAJOR — STILL OPEN: A Log interrupted by iOS returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS kills the app after the submission reaches the journal but before the set commits, recovery retains the values but displays an ordinary unchecked row. The user may believe the earlier tap saved it; the set remains absent unless retried. Finish separately detects the unresolved submission.  
   **Exact fix:** Carry recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload, clearing the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: An update takeover can block an active workout’s next screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts after an update is applied but before the takeover callback checks activity, the new service worker can remove old cached files while the page defers its reload. A later lazy-loaded screen, including Finish, can fail to load. Sets already committed remain in IndexedDB, but completing the workout can be blocked.  
   **Exact fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already occurred, provide a safe reload into the new version with durable activity state restored. Test a start between update application and takeover.

This was a read-only source audit of Log, Edit, Delete, Undo, Finish, update and recovery paths, including failed-write handling. The timing cases are source-traced; I did not inject IndexedDB failures, run tests, or reproduce an iOS kill on a physical phone. The review cannot establish that every possible interruption is safe. No files were edited.