STATUS: HANDLED by Claude Dec 30 3:39 PM: 1 and 2 repeats (station ids need a stored-shape decision, v1.1; Log against a Finish in another copy is on the open list, not reproduced). 3 reproduced by a tester at the database level and recorded in open-bugs-1201.md: real, very unlikely, and its full fix is the one-journal-slot-per-row change the owner deferred to v1.1 on Dec 27. 4 repeat (open list, MINOR).

I found four issues in completed features. All were reported earlier and remain visible in the current source. The two saving races are **not reproduced**; their impact depends on the conditions described.

1. **MAJOR — STILL OPEN: Machine settings can describe a different station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings identify an exercise rather than a physical machine. If a gym has two stations for the same exercise with different starting resistance or plate-side counts, the app can calculate and save the wrong total. An unanswered cable exercise can also inherit a shared setting without confirmation.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying a shared cable setting.

2. **MAJOR — STILL OPEN, uncertain: Finish in another app context can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the row before its journal entry is registered, and registration waits until after a paint. If the durable draft mirror also fails and another context finishes during that interval, Finish can miss the submission; the delayed Log then meets an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the submitted payload before accepting Log. Retain and identify unsaved values if registration fails.

3. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)  
   Two contexts submitting different values for the same draft use the same journal ID. One journal entry can overwrite the other, and a successful Log can delete it. If the other draft also failed to persist and its context is killed before conflict recovery, that submission can be lost.  
   **Fix:** Give each submission a distinct operation ID and journal record, retaining the row ID separately. Delete only the matching operation when it commits or the user discards it.

4. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Historical workouts get their city from the gym’s current record. Changing the city can incorrectly create or suppress a first-visit result on a later finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without one as unknown.

For the weight audit, the paths reviewed retain the unit and applicable bar or machine base, plates, collars, side count and stack add-on in the saved load. Dumbbell pairs are stored as a combined total and displayed per hand. The previously reported rack-loss and unit-switch Undo issues have since been fixed, so I have not repeated them. Plate inventory tracks enabled **sizes**, not quantities; the app cannot verify that enough physical plates are available, and quantity controls are outside the completed scope reviewed.

This was a targeted, read-only source review, not an exhaustive proof. I consulted relevant earlier reports but did not read every archived report or source file, run the app or tests, inject failures, or reproduce the scenarios on an iPhone. No files were edited.