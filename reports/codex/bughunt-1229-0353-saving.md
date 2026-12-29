STATUS: HANDLED by Claude Dec 29: nothing new; all six are on the open list (reports/codex/open-bugs-1201.md). Item 6 was tried on Dec 29 (retrying the quick store), failed review with two copies open and was taken out.

The review found six **still-open** risks in completed features. Four are narrow, cross-context sequences traced in source but not reproduced; they need fault-injection tests before their exact outcomes can be confirmed.

1. **MAJOR — STILL OPEN, uncertain: Finish can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft, but journal registration waits until after a paint. If the IndexedDB draft mirror fails and another app context finishes in that interval, Finish can miss the submission. The delayed Log then finds an ended workout, leaving the set out of the finished workout.  
   **Fix:** Coordinate Log admission and Finish across contexts, including without Web Locks. Under that coordination, verify the workout is active and durably register the submitted payload before accepting Log. If registration fails, retain the values and identify them as unsaved.

2. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can erase a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)  
   Two contexts can submit different values for the same draft ID. Their journal entries use that same ID, so one can overwrite the other and the first successful commit can delete the remaining entry. If the second values also failed to persist as a draft and iOS kills that context before conflict recovery, they can be lost.  
   **Fix:** Give each submission a distinct operation ID and journal entry, keeping the draft ID separately. Delete only the matching operation after its payload commits or the user explicitly discards it.

3. **MAJOR — STILL OPEN, uncertain: One context can overwrite another’s newer draft copy.**  
   [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89)  
   While context A’s IndexedDB transaction runs, context B can put newer input into shared localStorage and queue its own database write. A can publish its older snapshot over B’s localStorage value. If iOS kills B before its queued transaction commits, B’s input may be absent from both stores.  
   **Fix:** Coordinate draft publication across contexts. Before replacing localStorage, compare it with the value observed when the transaction began and merge or preserve newer changes.

4. **MAJOR — STILL OPEN, uncertain: Finish and Undo can hide the warning for memory-only values.**  
   [draftAutoRetry.ts:106](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:106), [draftAutoRetry.ts:148](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:148)  
   If both stores refuse typed values and another context finishes the workout, retry clears the unsaved warning because the workout ended. If Finish is then undone, the first context can still hold those values only in memory without a warning; an iOS kill can lose them.  
   **Fix:** Keep the warning and values until they are durably stored or explicitly discarded. Resume safe retry and reconciliation if the workout reopens.

5. **MAJOR — STILL OPEN: Machine settings can produce a wrong saved load.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical station, and an unanswered cable exercise can inherit a shared cable answer. If two stations used for the same exercise have different starting resistance, loaded sides or stack increments, the displayed and saved load can be wrong.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

6. **MINOR — STILL OPEN: A recovered local store is not used while IndexedDB remains unavailable.**  
   [draftAutoRetry.ts:126](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:126)  
   After localStorage initially refuses a draft and IndexedDB becomes authoritative, localStorage can recover while IndexedDB starts refusing writes. Retry will not use the recovered local store in that state. The user sees a warning, but typed values remain vulnerable to closing the app until IndexedDB succeeds.  
   **Fix:** Add a guarded recovery path that merges dirty rows into the current local snapshot only if neither store has changed those rows since the refusal. Preserve deletions and newer changes from other contexts.

I traced Log, Edit, Delete, Undo, Finish, update and restart handling, including failed writes, against the relevant earlier reports. This was a read-only source review: I did not run fault-injection tests or kill the app on a physical iPhone, so it does not establish that every interruption ordering is safe. No files were edited.