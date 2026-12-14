I found three issues in the built workout save and recovery flows. All were reported earlier and remain **STILL OPEN** in the current source.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)

   A Log tap marks the draft before its IndexedDB journal registration. If another app context finishes the workout before that registration or the draft mirror lands, Finish can save without the set. The delayed Log then encounters an ended workout.

   **Fix:** Coordinate submission admission with Finish using the same cross-context session lock. Verify the workout is active and durably register the submitted payload before admitting it; keep the row visibly pending until admission succeeds. Finish must refuse unresolved submissions and preserve them for Finish Undo.

2. **MAJOR — STILL OPEN: A Log interrupted by iOS returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)

   If iOS kills the app after a submission reaches the journal but before its set commits, recovery retains the values but shows an ordinary unchecked row. The user can continue without realizing the earlier Log needs retrying; the set remains absent from history. Finish separately detects the unresolved submission.

   **Fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload, and clear the warning only after its write commits.

3. **MAJOR — STILL OPEN: An update takeover can prevent the next workout screen from loading.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:106](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:106)

   If a workout starts after an update is applied but before the takeover callback checks activity, the new service worker can remove old cached files while the page defers its reload. A later lazy-loaded screen, including Finish, can fail to load. Sets already committed remain in IndexedDB, but normal completion can be blocked.

   **Fix:** Coordinate workout start with update application so they cannot cross that boundary. If takeover has already occurred, ensure the page can safely reload into the new version with durable workout state restored. Add an integration test that starts a workout between update application and takeover.

This was a read-only source audit at `4e9b3788`, including Log, Edit, Delete, Undo, Finish, update and restart paths and their failed-write handling. The timing cases are source-traced; I did not inject IndexedDB failures or reproduce them on an iPhone. I did not repeat the earlier payload-matching and retry-order findings because the current source contains the corresponding SV5 fixes.