I found three **MAJOR** issues in completed workout flows. All appeared in earlier reports and remain open in the current source.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the draft before its IndexedDB journal registration completes. If another context finishes in that interval, Finish can save the workout without that set; the delayed Log then encounters an ended workout.  
   **Exact fix:** Admit submissions under the same cross-context session lock as Finish. While holding it, check that the workout is active and durably register the payload. Keep the row visibly pending until registration succeeds; if Finish wins, retain the values and report that the Log was not accepted. Ensure the lock also coordinates contexts on browsers without Web Locks.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS kills the app after a submission reaches the journal but before its set commits, recovery retains the values but displays an ordinary unchecked row. The user may assume the earlier tap saved it; the set is absent unless retried. Finish separately detects the unresolved submission.  
   **Exact fix:** Carry the recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after its write commits.

3. **MAJOR — STILL OPEN: An update takeover can block an active workout’s next screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:106](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:106)  
   If a workout starts after an update is applied but before the takeover callback checks activity, the new service worker can remove old cached files while the page defers its reload. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB, but normal completion can be blocked.  
   **Exact fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already occurred, provide a safe reload into the new version with durable workout state restored. Add an integration test that starts a workout between update application and takeover.

This was a read-only source audit of Log, Edit, Delete, Undo, Finish, update, restart and failed-write paths. The races are source-traced; I did not inject IndexedDB failures, run the tests, or reproduce termination on a physical iPhone. The audit does not establish that every interruption is safe. No files were edited.