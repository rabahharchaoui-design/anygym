I found three issues in the built save and recovery flows. All were reported earlier and remain **STILL OPEN** in checkout `070772f9`.

1. **MAJOR — STILL OPEN: Finish can omit a set being submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A tap marks the draft before its journal registration, but that registration does not share Finish’s session lock. If another context finishes before the submission reaches the IndexedDB draft mirror or journal, Finish can end the workout without it. The delayed Log then finds an ended workout.  
   **Exact fix:** Admit each submission under the same cross-context session lock as Finish. Check that the workout is active and durably register the submission before releasing the lock. Finish must refuse unresolved registrations and preserve them for Finish Undo; show the check as pending until admission succeeds.

2. **MAJOR — STILL OPEN: A Log interrupted by iOS returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS kills the app after a submission is journaled but before the set commits, recovery retains its values, but displays an ordinary unchecked row. The lifter can continue believing the earlier tap recorded the set; it remains absent from history unless retried. Finish separately detects unresolved submissions.  
   **Exact fix:** Carry the recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after its commit succeeds.

3. **MAJOR — STILL OPEN: An update takeover can leave an active workout unable to load its next screen.**  
   [pwa.ts:24](/Users/rabah/projects/anygym/src/pwa.ts:24), [pwaUpdate.ts:103](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:103)  
   In the narrow interval after an update is applied but before its takeover callback checks activity, a workout can start. The new service worker has taken control and removed the old cached files, while the reload waits for the workout to end. A lazy-loaded screen such as Finish can then fail to load, preventing normal completion. The saved sets remain in IndexedDB.  
   **Exact fix:** Coordinate starting a workout and applying an update so they cannot cross that boundary; once takeover has occurred, ensure the page can reload into the new version with its durable workout state restored. Cover a start between update application and takeover in an integration test.

The earlier findings about Finish accepting a different draft payload and retry/Undo producing duplicate set orders have corresponding SV5 fixes in this checkout, so I have not repeated them.

This was a read-only source audit of Log, Edit, Delete, Undo, Finish, updates, and restart recovery, including failed-write paths. I did not inject IndexedDB failures or reproduce the timing cases on an iPhone; the races above are source-traced and retain that limitation. No files were edited.