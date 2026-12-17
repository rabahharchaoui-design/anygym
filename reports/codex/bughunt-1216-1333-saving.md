I found three issues in the built workout flows. All were reported earlier and are **still open** in the current source.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)

   A Log tap marks the draft before its IndexedDB mirror or journal write completes. If another app context finishes the workout in that interval, Finish can save it without the set. The delayed Log then finds that the workout has ended.

   **Exact fix:** Admit each submission under the same cross-context session lock used by Finish. While holding the lock, check that the workout is active and durably register the submitted payload. Keep the row visibly pending until registration succeeds. If Finish wins the lock, report that the Log was not accepted and retain its values.

2. **MAJOR — STILL OPEN: A Log interrupted by iOS returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)

   If iOS kills the app after the submission reaches the journal but before the set commits, recovery retains its values but displays an ordinary unchecked row. The user may think the earlier tap saved it; the set remains absent from history unless retried. Finish separately detects the unresolved submission.

   **Exact fix:** Carry the recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after its write commits.

3. **MAJOR — STILL OPEN: An update takeover can block the next workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:106](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:106)

   If a workout starts after an update is applied but before the takeover callback checks activity, the new service worker can remove old cached files while the page defers its reload. A later lazy-loaded screen, including Finish, can fail to load. Sets already committed remain in IndexedDB, but normal completion can be blocked.

   **Exact fix:** Coordinate workout start and update application so they cannot cross that boundary. Once takeover has occurred, support a safe reload into the new version with durable workout state restored. Add an integration test that starts a workout between update application and takeover.

The earlier findings about Finish accepting a different payload as saved and retry plus Undo producing duplicate set orders have corresponding SV5 fixes, so I have not repeated them.

This was a read-only source review of Log, Edit, Delete, Undo, Finish, update and restart paths, including failed-write handling. The races above are source-traced; I did not inject IndexedDB failures or reproduce iOS termination on a physical phone. The review does not establish that every possible interruption is safe. No files were edited.