STATUS: HANDLED by Claude Dec 28: nothing to fix now; all four are two-copy or stored-shape cases. (1) was NOT on the open list (my first mark said it was); added today (reports/codex/open-bugs-1201.md). (2) one journal slot per row id: G deferred to v1.1 on Dec 27; (3) review minor 4 of the draft warning fix; (4) machine settings per station: v1.1.

The review found three save-safety risks and one load-recording issue in completed features. All were raised in earlier reports and remain **STILL OPEN** in the code reviewed. The save-safety scenarios involve multiple app contexts and storage failures; I did not reproduce them, so their reachability remains uncertain.

1. **MAJOR — STILL OPEN, uncertain: Finish can miss a Log in another context.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Log marks the row before its journal registration, which starts after a paint. If the IndexedDB draft-mirror write fails and another context finishes during that interval, Finish may see neither the submission nor its journal entry. The delayed Log then encounters an ended workout, leaving the set out of the finished workout.

   **Fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the submission before acknowledging it. If registration fails, retain and identify the unsaved values. Provide cross-context coordination when Web Locks is unavailable. Add a test that pauses before journal registration, fails the mirror write, and finishes from another context.

2. **MAJOR — STILL OPEN, uncertain: Conflicting Logs share one journal slot.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)

   Two contexts can submit different values for the same draft ID. Each journal write uses that ID, and a successful Log deletes the journal entry by ID. One submission can therefore replace the other’s journal entry, which the first Log can then delete. If the other values do not survive in a draft copy and its context is killed before conflict recovery, they can be lost. I have not established that full failure sequence in a browser.

   **Fix:** Give each submission a distinct operation ID and journal record, preserving its row ID separately. Delete only the matching operation when its payload commits or is explicitly discarded. Test conflicting submissions with interrupted recovery and failed draft persistence.

3. **MAJOR — STILL OPEN, uncertain: An unsaved warning can clear after Finish and Undo in another context.**  
   [draftAutoRetry.ts:102](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:102)

   If both stores refuse a typed draft and another context finishes the workout, automatic retry treats the workout as over and clears the warning. If Finish is undone, this context can still hold the values only in memory without warning; closing it could lose them.

   **Fix:** Keep the warning and values until they are durably saved or explicitly discarded. If the workout is reopened, resume safe retry. Test storage failure followed by Finish, Undo and restart across two contexts.

4. **MAJOR — STILL OPEN: Machine settings can produce a wrong saved load.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Machine settings are keyed by exercise rather than physical station, and an unanswered cable exercise can inherit a shared cable answer. Different stations can have different starting resistance or loaded sides, so the app can display and save the wrong load.

   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

The earlier disappearing-warning finding for ordinary draft failures has a current durability warning and retry mechanism, so I did not repeat it. I traced the Log, Edit, Delete, Undo, Finish, update and restart paths and checked relevant prior reports; this was a **read-only source review**, not an exhaustive proof. I did not run fault-injection tests or terminate the app on an iPhone. No files were edited.