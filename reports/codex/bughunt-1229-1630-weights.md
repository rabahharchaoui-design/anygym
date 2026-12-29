STATUS: HANDLED by Claude Dec 29: nothing new; all four are on the open list (reports/codex/open-bugs-1201.md); the journal slot change is deferred to v1.1 by the owner.

I found four issues in completed features. All were reported previously and remain **STILL OPEN** in the current source. The two saving races are source-traced but unconfirmed by reproduction.

1. **MAJOR — STILL OPEN: Machine settings can belong to a different physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings identify the exercise rather than the machine. Two stations used for the same exercise can have different starting resistances, stack increments or plate-side counts, yet the app applies the same answers. An unanswered cable exercise can also inherit an old shared cable answer. The resulting displayed and saved weight may therefore use the wrong equipment’s settings.  
   **Fix:** Give each physical station a stable, gym-specific ID; let the user select it; and associate its settings and saved loads with that ID. Require confirmation before using a legacy shared cable answer for a station.

2. **MAJOR — STILL OPEN: Undoing a unit switch can erase newer equipment answers.**  
   [equipment.ts:117](/Users/rabah/projects/anygym/src/db/equipment.ts:117)  
   Undo restores the entire pre-switch gym record. If equipment answers change in another app context before Undo, those newer answers are overwritten, potentially changing subsequent weight choices and calculations. The cross-context scenario has not been reproduced.  
   **Fix:** Reverse the unit switch transactionally while preserving later equipment changes and answers for both units. Detect a superseded switch and refuse a stale Undo with an explanation.

3. **MAJOR — STILL OPEN, uncertain: Finish in another context may omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:117](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:117)  
   Log marks the draft before its IndexedDB journal entry is registered, which happens after a paint. If the durable draft mirror also fails and another context finishes during that interval, Finish may miss the submission; the delayed Log then finds an ended workout. I have not reproduced this race.  
   **Fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the submitted payload before accepting Log; retain and identify unsaved values if registration fails.

4. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:187](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:187), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)  
   Two contexts submitting different values for the same draft use the same journal ID. One journal entry can overwrite the other, and a successful Log can delete it. If the other draft also failed to persist and its context closes before conflict recovery, that submission can be lost. I have not reproduced this race.  
   **Fix:** Assign each submission a distinct operation ID and journal record, keeping the row ID separately. Delete only the matching operation when it commits or the user discards it.

The weight paths reviewed store the unit and relevant bar or machine base, plates, collars, side count and stack add-on with the load. Dumbbell pairs are stored as a combined total and displayed per hand. The solver treats each enabled plate size as available in unlimited quantities; the completed specification defines size toggles rather than quantity tracking, so it cannot verify that the gym has enough individual plates.

This was a targeted read-only source review, not an exhaustive proof or an iPhone test. I consulted the earlier weight reports and checked the current paths, but did not read every report in the archive or run the app or tests. The required status command could not write its log in the read-only environment. No files were edited.