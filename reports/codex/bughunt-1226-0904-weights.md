STATUS: HANDLED by Claude Dec 26 12:39 PM: four known items. 1 and 3 are product calls FOR G; 2 is the two-context case (not reproduced, FOR G); 4 (3.125 lb shown as 3.1) is with a builder on fix-crash-reload.

1. **MAJOR — STILL OPEN: Machine settings can belong to the wrong physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings identify an exercise rather than a physical machine. Two stations used for the same exercise can have different starting resistance, loaded sides, or stack increments. An unanswered cable exercise can also inherit an older shared cable answer. The app can consequently show and save a load calculated for the wrong station.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID; let the user select it; and associate its settings and saved loads with that ID. Require confirmation before applying inherited cable settings. Earlier reports say this product change awaits G’s decision.

2. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A row appears checked before its durable registration completes. If another app context finishes the workout in that interval, Finish can miss the submission, and the delayed write then finds an ended workout. **This is a source-traced race; I did not reproduce its timing.**  
   **Exact fix:** Register each submission under the same cross-context session lock used by Finish, while checking that the workout is active. Keep the check pending until registration succeeds; if Finish wins, retain the values and tell the user the set was not accepted.

3. **MAJOR — STILL OPEN: An unseen Quick exercise demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are not precached, and background warming covers the current plan. A user who loses signal before opening a Quick exercise outside that plan may have no demo in the gym.  
   **Exact fix:** Download eligible Quick exercise frames for offline use, show download readiness and retry, and test an unvisited exercise outside the current plan after disconnecting. Earlier reports say the download scope awaits G’s decision.

4. **MINOR — STILL OPEN: An older saved dumbbell weight can display as a different weight.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a 3.125 lb dumbbell. The rack formatter preserves it, but set wording and last-time cells use the general formatter and can display **3.1 lb** for the saved weight.  
   **Exact fix:** Use exact-precision formatting for stored dumbbell weights in set, history, and record displays. Reserve rounded output for values explicitly identified as approximate.

The traced load paths retain the selected unit and the relevant bar or machine base, plates, side count, and stack add-on in the saved load. Plate inventory represents enabled **sizes**, not quantities, so it cannot establish whether the gym has enough plates for a suggested loading; the inventory controls are outside the completed scope reviewed.

This was a read-only source review. I did not edit files, run the app or tests, or reproduce these cases on an iPhone. The required status script ran, but the read-only environment prevented it from writing its log.