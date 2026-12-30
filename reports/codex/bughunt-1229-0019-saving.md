STATUS: HANDLED by Claude Dec 29: nothing new; all five are on the open list (reports/codex/open-bugs-1201.md).

I found five **still-open** risks in completed features. The first four require two app contexts and specific timing or storage failures; they are source-traced but **not reproduced**, so their exact outcomes need fault-injection tests.

1. **MAJOR — STILL OPEN, uncertain: Finish can omit a tapped set in another context.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Log marks the draft before registering its journal entry, which begins after a paint. If the IndexedDB draft mirror fails and another context finishes during that gap, Finish can miss the submission. The delayed Log then finds an ended workout, so the tapped set is absent from the saved workout.

   **Fix:** Coordinate Log admission and Finish across contexts, including browsers without Web Locks. Under that coordination, check that the workout is active and durably register the submitted payload. If registration fails or Finish wins, retain the values and identify them as unsaved. Test a failed mirror with journal registration paused while another context finishes.

2. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can erase a submission’s recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:127](/Users/rabah/projects/anygym/src/db/workoutSets.ts:127)

   Two contexts can submit different values under the same draft ID. Their journal entries share that ID, and a successful Log deletes the entry by ID. One submission can overwrite the other’s recovery record, which the first commit can then remove. If the second values also failed to persist as a draft and iOS kills that context before conflict recovery, they can be lost.

   **Fix:** Give each submission its own operation ID and journal entry, keeping the row ID separately. Remove only the matching operation when its payload commits or the user explicitly discards it. Test conflicting submissions with draft persistence failing and recovery interrupted.

3. **MAJOR — STILL OPEN, uncertain: One context can overwrite another’s newer draft copy.**  
   [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89), [drafts.ts:103](/Users/rabah/projects/anygym/src/lib/drafts.ts:103)

   While context A’s IndexedDB transaction is running, context B can write newer input to shared localStorage and queue its own database write. A can then publish its older snapshot over B’s localStorage value. If iOS kills B before its queued transaction commits, B’s input may be absent from both stores.

   **Fix:** Coordinate draft publication across contexts. Before replacing localStorage, compare it with the value observed when the transaction began and merge or preserve any newer changes. Test by pausing A’s transaction, writing B’s draft, letting A publish, and terminating before B commits.

4. **MAJOR — STILL OPEN, uncertain: Finish and Undo can hide the warning for memory-only values.**  
   [draftAutoRetry.ts:106](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:106), [draftAutoRetry.ts:148](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:148)

   If both stores refuse typed values and another context finishes the workout, automatic retry treats the workout as over and clears the unsaved warning. If Finish is then undone, the first context can still hold those values only in memory without a warning. An iOS kill can lose them.

   **Fix:** Keep the warning and values until they are durably stored or explicitly discarded. Resume safe retry when the workout reopens. Test failed storage followed by Finish, Undo, and restart across two contexts.

5. **MAJOR — STILL OPEN: Machine settings can produce a wrong saved load.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Settings are keyed by exercise rather than physical station, and an unanswered cable exercise can inherit a shared cable answer. If two stations used for the same exercise have different starting resistance, loaded sides, or stack increments, the displayed and saved load can be wrong for the station in use.

   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask for confirmation before applying a legacy shared cable answer. The earlier report records this stored-shape change as deferred to v1.1.

I traced Log, Edit, Delete, Undo, Finish, update, restart, and failed-write paths against the earlier reports. The previously reported update-retry issue has a current reload safeguard, so I did not repeat it. The prior delete-acknowledgement report was subsequently tested and classified as harmless in the project’s open-bugs record.

This was a read-only source review. I did not inject IndexedDB failures or terminate the app on a physical iPhone, so it does not prove every interruption ordering safe. No files were edited.