STATUS: HANDLED by Claude Dec 28: nothing new; all four are on the open list (reports/codex/open-bugs-1201.md).

I found one open defect that can make the app save the wrong lifted weight, plus two previously reported saving risks and one historical-data defect. The saving risks are source-traced but unconfirmed in a running app.

1. **MAJOR — STILL OPEN: Machine settings can belong to a different station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60), [equipment.ts:43](/Users/rabah/projects/anygym/src/db/equipment.ts:43)

   Machine answers are keyed by exercise, rather than physical station. Two machines used for the same exercise can therefore share a starting resistance or side count even when they differ. An unanswered cable exercise can also inherit a shared cable answer without confirmation. The app can show and save a load calculated for equipment the user did not use.

   **Exact fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying a shared cable answer.

2. **MAJOR — STILL OPEN, uncertain: Finish in another app context can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Log marks the draft before registering its journal entry; registration waits until after a paint. If the draft’s IndexedDB mirror fails and another context finishes in that interval, Finish can miss the submission. The delayed Log then encounters an ended workout.

   **Exact fix:** Coordinate Log admission and Finish across contexts. Within that coordination, check that the workout is active and durably register the submitted payload before accepting Log. Retain and identify unsaved values if registration fails.

3. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:89](/Users/rabah/projects/anygym/src/db/workoutSets.ts:89)

   Two contexts submitting different values for the same draft use the same journal ID. One journal entry can replace the other, and a successful Log can delete it. If the other draft also failed to persist and its context is killed before conflict recovery, the user can lose that submission.

   **Exact fix:** Give each submission a distinct operation ID and journal record, retaining the row ID separately. Delete only the matching operation when it commits or the user discards it.

4. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)

   Past workouts get their city from the gym’s current record. Changing it can incorrectly create or suppress a first-visit result on a later finish screen.

   **Exact fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without one as unknown.

For the weight audit, I traced the main load constructors and logging path: saved loads retain their unit and, where applicable, bar or machine base, plates, collar weight, side count and stack add-on. Dumbbell pairs are stored as a combined total and worded per hand. Unit switches keep separate equipment answers, and incompatible pending picks are refused. Plate inventory tracks enabled **sizes**, not quantities; quantity controls are outside the completed scope.

The earlier dumbbell “Last time” message defect is fixed in this checkout, so it is not repeated. This was a targeted, read-only source review at `a91805d8`, not an exhaustive proof: I consulted relevant earlier reports, but did not read the entire archive, run tests, or reproduce the scenarios on an iPhone. No files were edited.