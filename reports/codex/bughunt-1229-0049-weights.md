STATUS: HANDLED by Claude Dec 29: nothing new; all five are on the open list (reports/codex/open-bugs-1201.md): two need a stored-shape change (v1.1), the unit-switch Undo is the Dec 1 entry, two need two copies of the app at once.

I found five issues in completed features. All were reported earlier and are **still open** in the source reviewed. The two saving races are possible failures traced through the code; I did not reproduce them.

1. **MAJOR — STILL OPEN: Machine settings can belong to a different physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60), [equipment.ts:43](/Users/rabah/projects/anygym/src/db/equipment.ts:43)

   Settings are keyed by exercise rather than physical machine. Two machines used for the same exercise can have different starting resistance or plate-side counts, but the app uses the same answer for both. A cable exercise can also inherit a shared cable setting without confirmation. The resulting total can be shown and saved for equipment the user did not use.

   **Exact fix:** Give each physical station a stable, gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying a shared cable answer.

2. **MAJOR — STILL OPEN: Undoing a unit switch can erase newer equipment settings.**  
   [equipment.ts:117](/Users/rabah/projects/anygym/src/db/equipment.ts:117)

   Undo replaces the gym with its entire pre-switch record, preserving only whether it is active. If equipment settings change in another app context before Undo, those newer answers are lost. That can change the equipment and weights offered later. The overwrite follows from the code; I did not reproduce the cross-context scenario.

   **Exact fix:** Reverse only the unit switch transactionally, preserving later changes and both units’ current equipment answers. Detect a superseded switch and refuse its stale Undo with an explanation.

3. **MAJOR — STILL OPEN, uncertain: Finishing in another app context can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Log marks the draft before registering its journal entry, and registration waits until after a paint. If the durable draft mirror fails and another context finishes in that interval, Finish can miss the submission; the delayed Log then finds an ended workout.

   **Exact fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the submitted payload before accepting Log. Keep and identify the unsaved values if registration fails.

4. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)

   Two contexts submitting different values for the same draft use the same journal ID. One entry can overwrite the other, and a successful Log can delete that entry. If the other draft also failed to persist and its context is killed before conflict recovery, its submission can be lost.

   **Exact fix:** Give each submission a distinct operation ID and journal record, keeping the row ID separately. Delete only the matching operation when it commits or the user discards it.

5. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)

   Historical workouts get their city from the gym’s current record. Changing it can incorrectly create or suppress a first-visit result on a later finish screen.

   **Exact fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

The weight paths reviewed store the unit and, as applicable, the bar or machine base, plates, collars, side count and stack add-on with the load. Dumbbell pairs are stored as a combined total and displayed per hand. Unit switches retain separate equipment answers, and incompatible pending picks are refused. Plate inventory tracks enabled **sizes**, not quantities; quantity controls are outside the completed scope.

This was a targeted, read-only source review at `ac16015b`, not an exhaustive proof. I consulted earlier relevant reports and the open-bug list, but did not read every archived report, run the app or tests, or reproduce the scenarios on an iPhone. No files were edited.