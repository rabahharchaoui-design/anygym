STATUS: HANDLED by Claude Dec 30: nothing new; all four are on the open list (reports/codex/open-bugs-1201.md).

I found **four previously reported issues that remain open** in the current source. The two saving races are based on source inspection and have not been reproduced.

1. **MAJOR — STILL OPEN: Machine settings can belong to the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine. Two stations used for the same exercise can have different starting resistance, plate-side counts or stack increments but share answers. An unanswered cable exercise can also inherit an older shared cable answer. The displayed and saved total can therefore describe a different station.  
   **Fix:** Assign each station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying a legacy shared cable answer.

2. **MAJOR — STILL OPEN: Undoing a unit switch can erase newer equipment answers.**  
   [equipment.ts:119](/Users/rabah/projects/anygym/src/db/equipment.ts:119)  
   Undo restores nearly the entire gym record from before the switch. If equipment settings have changed in another app context in the meantime, Undo overwrites those newer answers. Subsequent picks and calculations can use outdated bar, rack or machine settings.  
   **Fix:** Reverse the switch transactionally while preserving subsequent equipment changes and both units’ answers. Detect a superseded switch and refuse a stale Undo with an explanation.

3. **MAJOR — STILL OPEN, uncertain: Finishing in another context may omit a checked set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   The draft is marked submitted before its IndexedDB journal entry is registered. If the durable draft mirror also fails and another context finishes in that interval, Finish may miss the submission; the delayed Log then encounters an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the submitted payload before accepting the check. Preserve the values and identify them as unsaved if registration fails.

4. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:187](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:187), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)  
   Two contexts submitting different values for the same draft use the same journal ID. One journal entry can overwrite the other, and a successful Log can delete it. If the other draft also failed to persist and its context closes before conflict recovery, that submission can be lost.  
   **Fix:** Give each submission its own operation ID and journal entry, retaining the row ID separately. Delete only the matching operation after it commits or the user explicitly discards it.

The load constructors I traced save the unit and relevant bar or machine base, plates, collars, side count and stack add-on. Dumbbell pairs are stored as a combined total and displayed per hand. Plate inventory records enabled **sizes**, not quantities, so it cannot verify that enough individual plates are present; PLAN identifies inventory controls as not built.

This was a read-only source review, not an exhaustive proof or an iPhone test. I checked earlier weight reports and the open-bug record against the current code; I did not run the app or tests. The required status script could not write its log in the read-only environment.