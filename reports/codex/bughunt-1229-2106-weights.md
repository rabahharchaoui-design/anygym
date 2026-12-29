STATUS: HANDLED by Claude Dec 29: nothing new; every item is a repeat that is on the open list (reports/codex/open-bugs-1201.md) or already fixed.

I found four issues in completed functionality. All were reported earlier and remain **STILL OPEN** in the current source. The two cross-context saving races are source-traced but not reproduced.

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine. Two stations used for the same exercise can have different starting resistance or plate-side counts, yet share the same answers. An unanswered cable exercise can also inherit an older shared cable answer. The app can consequently show and save a total calculated for a different station.  
   **Exact fix:** Give each physical station a stable, gym-specific ID, let the user select it, and store its starting resistance, side count and stack increment under that ID. Save the ID with each load and require confirmation before applying a legacy shared cable answer.

2. **MAJOR — STILL OPEN: Undoing a unit change can erase newer equipment settings.**  
   [equipment.ts:118](/Users/rabah/projects/anygym/src/db/equipment.ts:118)  
   Undo restores almost the entire gym record from before the unit switch. If equipment answers change in another app context before Undo, those newer answers are overwritten. Later weight calculations or choices can then use the old settings. The cross-context sequence has not been reproduced.  
   **Exact fix:** Reverse the unit switch transactionally while preserving subsequent equipment changes and the answers for both units. Detect a superseded switch and refuse a stale Undo with an explanation.

3. **MAJOR — STILL OPEN, uncertain: Finishing in another context may omit a checked set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:117](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:117)  
   The UI marks the draft submitted before its IndexedDB journal entry is registered, which happens after a paint. If the durable draft mirror also fails and another context finishes during that interval, Finish may miss the submission; the delayed Log then finds an ended workout.  
   **Exact fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the submitted payload before accepting the check. Preserve and identify unsaved values if registration fails.

4. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:187](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:187), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)  
   Two contexts submitting different values for the same draft use the same journal ID. One entry can overwrite the other, and a successful Log can delete it. If the other draft also failed to persist and its context closes before conflict recovery, that submission can be lost.  
   **Exact fix:** Give each submission its own operation ID and journal entry, retaining the row ID separately. Delete only the matching operation after it commits or the user explicitly discards it.

The reviewed load builders save the unit and relevant bar or machine base, plates, collars, side count and stack add-on. Dumbbell pairs are stored as a combined total and displayed per hand. Plate inventory records enabled **sizes**, not quantities, so it cannot verify that enough individual plates are present.

This was a targeted, read-only source review, not an exhaustive proof or an iPhone test. I consulted earlier weight reports and relevant open-bug records, but did not read the entire report archive or run the app or tests. No files were edited.