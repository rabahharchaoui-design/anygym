STATUS: HANDLED by Claude Dec 26 5:14 PM: nothing new. Every item is either fixed on the held branch integ-1226 (crash screen, edge swipe, 3.125 lb wording; Codex reads s4-run, where these wait for G's yes), a Codex job in test (unit rack, city history), or a product call FOR G on PLAN (machine stations, all demos offline, two contexts).

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine. Two stations for the same exercise can have different starting resistance, loaded sides or stack increments. An unanswered cable exercise can also inherit a shared cable answer without confirmation. The displayed and saved load can therefore describe a different station from the one used.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID; let the user select it; associate settings and saved loads with that ID; and require confirmation before applying inherited cable settings. Earlier reports identify this as awaiting an owner decision.

2. **MAJOR — STILL OPEN: Changing a gym’s units replaces its confirmed dumbbell rack with a preset.**  
   [equipment.ts:100](/Users/rabah/projects/anygym/src/db/equipment.ts:100)  
   Switching from lb to kg or back replaces the saved range with the gym-type preset. The picker can offer weights the gym does not have, and switching back after the undo opportunity does not restore the original rack. A user can consequently select and log a weight based on an incorrect rack.  
   **Exact fix:** Preserve confirmed racks with their units. Require confirmation of the actual rack before offering weights in the newly selected unit, and restore the prior confirmed rack when switching back.

3. **MAJOR — STILL OPEN, not reproduced: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A row can appear checked before its journal entry is durable. If another context finishes in that interval and cannot see the submitted draft, Finish can miss the set; the delayed Log then encounters an ended workout. This is a source-traced timing and failure scenario, not a reproduced result.  
   **Exact fix:** Register each submission under the same cross-context session coordination as Finish, checking that the workout is active while coordinated. Keep the check pending until registration succeeds; if Finish wins, preserve the values and explicitly report that the set was not accepted.

4. **MAJOR — STILL OPEN: An unseen Quick exercise demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, and background warming covers the current plan. After losing signal, an unvisited Quick exercise outside that plan can lack its form demo, despite the offline requirement.  
   **Exact fix:** Download eligible Quick demo frames for offline use, show download readiness and retry, and test an unvisited exercise outside the current plan after disconnecting. Earlier reports say the download scope awaits an owner decision.

5. **MINOR — STILL OPEN: A saved dumbbell weight can be displayed as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a **3.125 lb** dumbbell. The rack formatter preserves that precision, but saved-set wording and Last time cells can show **3.1 lb**.  
   **Exact fix:** Use exact-precision formatting for stored dumbbell weights in set, history and record displays; round only values labelled approximate.

6. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past sessions are assigned the gym’s current city. Changing it can incorrectly produce or suppress a first-visit result on a later Finish screen.  
   **Exact fix:** Snapshot the city on the session at workout start or finish and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

The load constructors I traced snapshot the unit and relevant bar or machine base, plates, collars, side count and stack add-on. Pending plate selections are checked against the current unit and enabled plate **sizes**. Inventory does not track quantities, so the app cannot establish whether enough physical plates are present; the related inventory controls are outside the completed scope.

This was a read-only source review, not an exhaustive proof of every path. I consulted recent reports and searched the archive for relevant findings, but did not read every report, run the app or tests, inject storage failures, or reproduce the flows on an iPhone. No files were edited.