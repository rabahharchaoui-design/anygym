STATUS: HANDLED by Claude Dec 28: nothing new, as the report says; all four are on the open list (reports/codex/open-bugs-1201.md): station settings need a stored-shape change (v1.1); the unit-switch Undo is the Dec 1 entry (line 35; needs a change made in the few seconds the Undo is on offer); two need two copies of the app at once.

I found four issues in completed features. All have been reported before and remain open in the source reviewed. The two saving races are **not reproduced** and depend on multiple app contexts and storage failures.

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60), [equipment.ts:43](/Users/rabah/projects/anygym/src/db/equipment.ts:43)

   Settings are keyed by exercise, not physical station. If two machines for the same exercise have different starting resistance or plate-side counts, the app can use one machine’s answer for the other and show and save the wrong total. An unanswered cable exercise can also inherit a shared cable setting without confirmation.

   **Exact fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying a shared cable answer.

2. **MAJOR — STILL OPEN: Undoing a unit switch can erase newer equipment settings.**  
   [equipment.ts:117](/Users/rabah/projects/anygym/src/db/equipment.ts:117)

   Undo restores the entire earlier gym record, except its active flag. If another app context changes equipment settings after the unit switch but before Undo, those newer answers are overwritten. This can remove a confirmed rack or machine setting and affect the weights offered or calculated later. The earlier open-bug list identifies the same whole-record rollback for plate colors; its effect on weight settings follows from the same code. This cross-context scenario was not reproduced.

   **Exact fix:** Make Undo a transactional reversal of the specific switch. Preserve subsequent changes and the current answers for both units; if the switch has been superseded, refuse the stale Undo and tell the user.

3. **MAJOR — STILL OPEN, uncertain: Finish in another context can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Log marks the draft before journal registration, which waits until after a paint. If the durable draft mirror fails and another context finishes during that interval, Finish can miss the submission. The delayed Log then encounters an ended workout.

   **Exact fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the submitted payload before accepting Log. Retain and identify the unsaved values if registration fails.

4. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can erase a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:89](/Users/rabah/projects/anygym/src/db/workoutSets.ts:89)

   Two contexts submitting different values for the same draft share a journal ID. One entry can overwrite the other and a successful Log can delete it. If the other draft also failed to persist and its context is killed before recovery, that submission can be lost.

   **Exact fix:** Give each submission a distinct operation ID and journal record, keeping the row ID separately. Delete only the matching operation when it commits or the user explicitly discards it.

The weight paths reviewed snapshot the unit and, where applicable, bar or machine base, plates, collars, side count and stack add-on in the saved load. Dumbbell pairs are stored as a combined total and displayed per hand. Plate inventory records enabled **sizes**, not quantities, so it cannot establish whether enough physical plates are available; quantity controls are outside the completed scope.

This was a targeted, read-only source review. I consulted the relevant earlier reports and open-bug list, but did not read every archived report or source file, run the app or tests, or reproduce the scenarios on an iPhone. No files were edited.