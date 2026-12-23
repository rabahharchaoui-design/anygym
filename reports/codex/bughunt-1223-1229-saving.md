STATUS: HANDLED by Claude Dec 23: all three are known and tracked in reports/codex/open-bugs-1201.md (none new); they touch set saving and the update takeover, Claude's lane, queued after the weights group.
I found three issues in completed workout flows. All were reported previously and are **STILL OPEN** in this checkout.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)

   A Log tap marks the draft before its IndexedDB journal registration completes. If another tab or app context finishes during that gap, its checks can miss the submission and save the workout without the set. The delayed Log then encounters a finished workout.

   **Exact fix:** Admit and durably register each submission under the same cross-context session lock as Finish, checking that the workout is active while holding it. Keep the row visibly pending until registration succeeds. If Finish wins, preserve the entered values and tell the user the Log was not accepted. Provide equivalent coordination when Web Locks is unavailable.

2. **MAJOR — STILL OPEN: A Log interrupted by an iOS kill returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)

   If the app is killed after a submission reaches the journal but before the set commits, recovery retains the values but displays an ordinary unchecked row. The set is absent unless the user retries it. Finish does detect the unresolved submission, but the row itself does not explain what happened.

   **Exact fix:** Carry the recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload; clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: An update takeover can block the next workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)

   A workout can start after an update is applied but before takeover checks activity. The new service worker can remove old cached files while the page defers reloading; a later lazy-loaded screen, including Finish, can then fail to load. Committed sets remain in IndexedDB, but the user can be blocked from completing the workout.

   **Exact fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. After takeover, provide a safe reload into the new version with durable activity state restored. Add an integration test that starts a workout between application and takeover.

This was a read-only source audit at commit `0198e827`. I traced Log, Edit, Delete, Undo, Finish, restart, update and failed-write handling, and checked earlier saving reports against the current code. The scenarios above are **source-traced**, not newly reproduced with injected IndexedDB failures or a physical iPhone kill; the audit cannot prove every interruption safe. No files were edited.