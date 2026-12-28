STATUS: HANDLED by Claude Dec 28: nothing new; the same four as hunts 1228-0803, -1137, -1338 and -1642, all on the open list (reports/codex/open-bugs-1201.md): three need two copies of the app at once, one needs a stored-shape change (v1.1).

The review found four issues in completed features. All were reported earlier and are **STILL OPEN** in the current source. The first three involve multiple app contexts and particular timing or storage failures; I traced the code but did not reproduce the complete sequences.

1. **MAJOR — STILL OPEN, uncertain: Finish can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Log marks the draft submitted before registering its journal entry, which starts after a paint. If the IndexedDB draft mirror fails and another app context finishes during that interval, Finish can see neither the submission nor its journal entry. The delayed Log then finds an ended workout, leaving the tapped set out. The logging context reports that the set did not save, but the finished workout is missing it.

   **Exact fix:** Coordinate Log admission and Finish across contexts, including when Web Locks is unavailable. Under that coordination, check that the workout is active and durably register the submitted payload before admitting the Log. Retain and identify the unsaved values if registration fails. Add a failed-mirror test that pauses before journal registration and finishes from another context.

2. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can erase one another’s recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)

   Two contexts can submit different values for the same draft ID. Their journal writes use the same key, and a successful Log deletes that key. One submission can overwrite the other’s journal entry, which the first commit can then remove. If the second values also failed to survive in a draft copy and iOS kills that context before conflict recovery, they can be lost.

   **Exact fix:** Give each submission a distinct operation ID and journal record, retaining the row ID separately. Delete only the matching operation when its payload commits or the user explicitly discards it. Test conflicting submissions with failed draft persistence and interrupted recovery.

3. **MAJOR — STILL OPEN, uncertain: Finish and Undo can clear the warning for memory-only values.**  
   [draftAutoRetry.ts:102](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:102), [draftAutoRetry.ts:144](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:144)

   If both stores refuse typed values and another context finishes the workout, automatic retry treats the workout as over and clears the unsaved warning. If Finish is then undone, the first context can still hold those values only in memory without a warning. An iOS kill can lose them.

   **Exact fix:** Keep the warning and values until they are durably stored or explicitly discarded. Resume safe retry when the workout reopens. Test failed storage followed by Finish, Undo and restart across two contexts.

4. **MAJOR — STILL OPEN: Machine settings can produce a wrong saved load.**  
   [exerciseLoad.ts:183](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:183), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Settings are keyed by exercise rather than physical station, and an unanswered cable exercise can inherit a shared cable answer. If two stations used for the same exercise have different starting resistance, loaded sides or stack increments, the displayed and saved load can be wrong for the station in use.

   **Exact fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask for confirmation before applying a legacy shared cable answer. The earlier report records this stored-shape change as deferred to v1.1.

I traced Log, Edit, Delete, Undo, Finish, update and restart handling, including failed writes, against the prior reports. Previously reported crash-reload and conflicting-payload issues have corresponding safeguards in this checkout and are not repeated. This was a read-only source review; I did not inject IndexedDB failures or terminate the app on a physical iPhone, so it does not prove every interruption ordering safe. No files were edited.