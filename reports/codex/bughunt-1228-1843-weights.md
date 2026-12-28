STATUS: HANDLED by Claude Dec 28: nothing new; the same three as earlier hunts today (machine settings per station, Finish in another copy, conflicting Logs), all on the open list (reports/codex/open-bugs-1201.md): one needs a stored-shape change (v1.1), two need two copies of the app at once.

I found one weight-calculation defect and two possible set-saving defects in completed work. All three were reported earlier and remain present in the current checkout.

1. **MAJOR — STILL OPEN: Machine settings can describe a different physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Settings are keyed by exercise rather than physical machine. Two stations for the same exercise can have different starting weights or plate-side counts but share an answer. A cable exercise can also inherit another station’s setting without confirmation. The app can therefore display and save a total calculated for the wrong equipment.

   **Exact fix:** Give each physical station a stable, gym-specific ID; let the user select it; and associate its settings and saved loads with that ID. Require confirmation before applying a shared cable answer.

2. **MAJOR — STILL OPEN, uncertain: Finishing in another app context can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Log marks the draft before its journal entry is registered, and the registration waits until after a paint. If the draft’s durable mirror fails and another context finishes in that interval, Finish can miss the set; the delayed Log then encounters an ended workout. This race is source-traced but **not reproduced** in this review.

   **Exact fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify that the workout is active and durably register the submitted payload before accepting Log. Retain and identify the unsaved values if registration fails.

3. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:89](/Users/rabah/projects/anygym/src/db/workoutSets.ts:89)

   Two contexts submitting different values for the same draft use the same journal ID. One entry can overwrite the other, and a successful Log can delete it. If the other draft also failed to persist and its context is killed before conflict recovery, that submission can be lost. This is source-traced and **not reproduced**.

   **Exact fix:** Give each submission its own operation ID and journal record, retaining the row ID separately. Delete only the matching operation when it commits or is discarded.

The weight path I traced snapshots the unit and, as applicable, bar or machine base, plates, collars, side count and stack add-on in the saved load. Dumbbell pairs are stored as a combined total and displayed per hand. Unit switches retain separate equipment answers, and incompatible pending picks are refused. Plate inventory tracks enabled **sizes**, not quantities, so it cannot verify that enough plates are physically available; quantity controls are outside the completed scope.

This was a targeted read-only source review at `b6d831f7`. I consulted relevant earlier reports, but did not read every report in the archive, run the app or tests, or reproduce these scenarios on an iPhone. No files were edited.