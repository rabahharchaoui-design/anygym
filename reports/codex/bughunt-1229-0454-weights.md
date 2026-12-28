STATUS: HANDLED by Claude Dec 29: nothing new; all five are on the open list (reports/codex/open-bugs-1201.md).

I found five issues in completed features at commit `68fe11e7`. All were reported earlier and remain present in the source. The two saving races are source-traced but **not reproduced**.

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, not physical machine. If two stations for the same exercise have different starting weights or plate-side counts, the app can use the wrong station’s settings and show and save the wrong total. An unanswered cable exercise can also inherit a shared cable setting without confirmation.  
   **Exact fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying a shared cable setting.

2. **MAJOR — STILL OPEN: Undoing a unit switch can erase newer equipment settings.**  
   [equipment.ts:117](/Users/rabah/projects/anygym/src/db/equipment.ts:117)  
   Undo replaces the gym with its entire pre-switch record, preserving only its active status. If equipment settings change in another app context before Undo, the newer answers are overwritten. This can change the weights offered or calculated later. I did not reproduce the cross-context scenario.  
   **Exact fix:** Reverse only the unit switch transactionally, preserving later changes and the current answers for both units. Detect a superseded switch and refuse a stale Undo with an explanation.

3. **MAJOR — STILL OPEN, uncertain: Finishing in another context can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft before its journal entry is registered, and registration waits until after a paint. If the durable draft mirror also fails and another context finishes in that interval, Finish can miss the submission; the delayed Log then encounters an ended workout.  
   **Exact fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify that the workout is active and durably register the submitted payload before accepting Log. Retain and identify unsaved values if registration fails.

4. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)  
   Two contexts submitting different values for the same draft use the same journal ID. One entry can overwrite the other, and a successful Log can delete it. If the other draft also failed to persist and its context is killed before conflict recovery, that submission can be lost.  
   **Exact fix:** Give each submission a distinct operation ID and journal record, keeping the row ID separately. Delete only the matching operation when it commits or the user discards it.

5. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Historical workouts get their city from the gym’s current record. Changing it can incorrectly create or suppress a first-visit result on a later finish screen.  
   **Exact fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without one as unknown.

For the weight audit, the paths reviewed retain the unit and, where applicable, bar or machine base, plates, collars, side count and stack add-on in the saved load. Dumbbell pairs are stored as a combined total and displayed per hand. Unit switches retain separate equipment answers, and incompatible pending picks are refused. Plate inventory tracks enabled **sizes**, not quantities, so the app cannot establish whether enough physical plates are available; quantity controls are outside the completed scope.

This was a targeted read-only source review, not an exhaustive proof. I consulted relevant earlier reports but did not read the entire archive, run the app or tests, or reproduce the scenarios on an iPhone. The required status command could not write its log in the read-only environment. No files were edited.