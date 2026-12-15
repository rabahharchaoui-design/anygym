The audit found three issues in built workout flows. All appeared in earlier reports and are **STILL OPEN** in the current source.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the draft before its submission reaches the shared IndexedDB mirror or journal. If another app context finishes during that interval, Finish can save without the set; the delayed Log then finds an ended workout.  
   **Exact fix:** Admit submissions under the same cross-context session lock as Finish. While holding it, verify that the workout is active and durably register the submitted payload. Show the row as pending until registration succeeds; if Finish wins the lock, clearly report that the submission was not accepted and preserve its values.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS kills the app after the submission is journaled but before the set commits, recovery retains the values but displays an ordinary unchecked row. The user may believe the earlier tap saved it. The set remains absent from history unless retried; Finish separately detects the unresolved submission.  
   **Exact fix:** Carry the recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after the write commits.

3. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:106](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:106)  
   If a workout starts after an update is applied but before the takeover callback checks activity, the new service worker can remove old cached files while the page defers its reload. A later lazy-loaded screen, including Finish, can fail to load. Sets already committed remain in IndexedDB, but normal completion can be blocked.  
   **Exact fix:** Coordinate workout start and update application so they cannot cross that boundary. If takeover has already occurred, support a safe reload into the new version with durable workout state restored. Add an integration test that starts a workout between update application and takeover.

This was a read-only source audit at `812781f8`, covering Log, Edit, Delete, Undo, Finish, updates, restart recovery, and failed-write handling. The timing cases are source-traced; I did not inject IndexedDB failures or reproduce them on a physical iPhone. The review does not prove that every possible interruption is safe. No files were edited.