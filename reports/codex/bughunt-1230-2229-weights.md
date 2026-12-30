STATUS: HANDLED by Claude Dec 30 10:32 PM: four repeats of hunt 1230-1328, none new; all on open-bugs-1201.md.

I found four issues in built functionality. Each was reported earlier and is **STILL OPEN** in the current source. The two cross-context saving scenarios have not been reproduced in this review.

1. **MAJOR — STILL OPEN: Machine settings can belong to a different station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, not physical machine. If a gym has two machines for the same exercise with different starting resistance or plate-side counts, the app can apply the first machine’s settings to the second and show and save the wrong total. An unanswered cable exercise can also inherit a shared cable setting without confirmation.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and store its settings and ID with the load. Require confirmation before using a legacy shared cable setting.

2. **MAJOR — STILL OPEN, uncertain: Finishing in another app context can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   The row is marked submitted before its IndexedDB journal entry is registered; registration waits until after a paint. If the durable draft mirror also fails and another context finishes in that interval, Finish can miss the submission and the delayed Log encounters an ended workout. This race was not reproduced here.  
   **Fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the submitted payload before accepting Log. Preserve and identify the values as unsaved if registration fails.

3. **MAJOR — STILL OPEN: Conflicting submissions can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:127](/Users/rabah/projects/anygym/src/db/workoutSets.ts:127)  
   Two contexts submitting different values for the same draft use the same journal ID. One entry can overwrite the other, and a successful Log can delete it. If the other draft also failed to persist and its context closes before conflict recovery, that submission can be lost. The earlier report records database-level reproduction; I did not reproduce the full user scenario.  
   **Fix:** Give each submission a distinct operation ID and journal entry, keeping the row ID separately. Delete only the matching operation when it commits or the user discards it.

4. **MINOR — STILL OPEN: Changing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Historical workouts get their city from the gym’s current record. Editing the city can incorrectly create or suppress a first-visit result on a later finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

In the weight paths inspected, new loads retain their unit and applicable bar or machine base, plates, collars, side count, and stack add-on. Dumbbell pairs are stored as a combined total and displayed per hand. The plate inventory records enabled **sizes**, not quantities, so the solver cannot verify that enough physical plates are available; quantity tracking is outside the completed scope reviewed.

This was a targeted, read-only source review, not an exhaustive proof or an iPhone test. I consulted relevant earlier reports and checked the findings against the current source; I did not run the app or tests, or inspect every archived report and source file. No files were edited.