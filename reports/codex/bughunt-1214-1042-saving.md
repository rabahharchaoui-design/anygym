I found three **MAJOR** issues in built workout flows. All were identified in earlier Codex reports and remain open in the current source.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)

   A Log tap marks the draft before registering it in the IndexedDB journal. If another app context finishes the workout before the draft mirror or journal write lands, Finish can save the workout without that set. The delayed Log then encounters an already finished workout.

   **Exact fix:** Admit each submission under the same cross-context session lock as Finish. Within that lock, verify the workout is active and durably register the submitted payload before releasing it. Keep the row visibly pending until registration succeeds; Finish must refuse unresolved submissions and preserve them for Finish Undo.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)

   If iOS kills the app after a submission is journaled but before the set commits, recovery retains its values, but the exercise shows an ordinary unchecked row. The user may believe their earlier tap recorded the set and continue; it remains absent from history unless retried. Finish separately detects the unresolved submission.

   **Exact fix:** Carry the recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after its write commits.

3. **MAJOR — STILL OPEN: An update takeover can prevent an active workout’s next screen from loading.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:106](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:106)

   If a workout starts after an update is applied but before the takeover callback checks activity, the new service worker can remove old cached files while the page defers its reload. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB, but normal completion can be blocked.

   **Exact fix:** Coordinate workout start and update application so they cannot cross that boundary. Once takeover has occurred, ensure the page can safely reload into the new version with durable workout state restored. Add an integration test that starts a workout between update application and takeover.

The review was read-only. These timing and failure cases are source-traced; I did not inject IndexedDB failures or reproduce them on a physical iPhone. I did not establish that every possible interruption interleaving is safe.