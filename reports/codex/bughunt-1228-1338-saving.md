STATUS: HANDLED by Claude Dec 28: nothing new; the same four as hunts 1228-0803 and 1228-1137, all on the open list (reports/codex/open-bugs-1201.md).

I found four open risks in built features. The first three require multiple app contexts and particular timing or storage failures; I traced them in the current source but did not reproduce the complete sequences.

1. **MAJOR — STILL OPEN, uncertain: Finish can omit a tapped set.** [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft before registering its journal entry, which starts after a paint. If the IndexedDB draft mirror fails and another app context finishes in that interval, Finish can see neither the submission nor its journal entry. The delayed Log then finds an ended workout, leaving the tapped set out.  
   **Fix:** Coordinate Log admission and Finish across contexts, including where Web Locks is unavailable. Under that coordination, check that the workout is active and durably register the submitted payload before admitting the Log. Keep and identify the unsaved values if registration fails.

2. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can overwrite one another’s recovery record.** [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:89](/Users/rabah/projects/anygym/src/db/workoutSets.ts:89)  
   Two contexts can submit different values under the same draft ID. Their journal writes share that ID, and a successful Log deletes the entry by ID. If one entry replaces the other, the first commit can remove the second submission’s recovery record. If the second draft also failed to persist and iOS kills its context before conflict recovery, its values can be lost.  
   **Fix:** Give each submission a distinct operation ID and journal record, with the row ID stored separately. Delete only the matching operation when its payload commits or the user explicitly discards it.

3. **MAJOR — STILL OPEN, uncertain: Finish and Undo can clear a warning for memory-only values.** [draftAutoRetry.ts:102](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:102)  
   If both stores refuse typed values and another context finishes the workout, automatic retry treats the workout as over and clears the unsaved warning. If Finish is then undone, the first context can still hold those values only in memory without a warning. An iOS kill can lose them.  
   **Fix:** Retain the warning and values until they are durably stored or explicitly discarded. Resume safe retry when the workout reopens.

4. **MAJOR — STILL OPEN: Machine settings can produce a wrong saved load.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical station, and an unanswered cable exercise can inherit a shared cable answer. If two stations used for the same exercise have different starting resistance, loaded sides or stack increments, the displayed and saved load can be wrong for the station in use.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask for confirmation before applying a legacy shared cable answer. This requires the stored-shape product decision noted in the earlier report.

I reviewed the Log, Edit, Delete, Undo, Finish, update and restart paths, including failed writes, against the earlier reports. Older crash-reload and interrupted-submission findings have corresponding safeguards in this checkout and are not repeated. This was a **read-only source review**: I did not inject failures or kill the app on a physical iPhone, so it does not prove every interruption ordering safe. No files were edited.