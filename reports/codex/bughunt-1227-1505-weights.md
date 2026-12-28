STATUS: HANDLED by Claude Dec 27: not fixed, recorded. Finding 3 is covered by the Dec 27 checkpoint bfe2ee01 (two-context saving); finding 4 is on the TF1 open list (line 44); findings 1 (settings per physical machine) and 2 (a unit switch replaces the confirmed dumbbell rack) are added to the open list today for a decision before beta.

I found four issues in completed features. All were reported earlier and remain open in the current source. The first two affect weight selection or calculation.

1. **MAJOR — STILL OPEN: Machine settings can describe a different physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings identify an exercise rather than the physical machine. Two machines for the same exercise can have different starting resistance, loaded sides or stack increments. An unanswered cable exercise can also inherit another station’s answer. The displayed and saved load can therefore describe the wrong station.  
   **Exact fix:** Give each machine a stable gym-specific ID, let the user select it, and associate settings and saved loads with that ID. Require confirmation before using inherited cable settings.

2. **MAJOR — STILL OPEN: Changing units replaces the confirmed dumbbell rack with a preset.**  
   [equipment.ts:100](/Users/rabah/projects/anygym/src/db/equipment.ts:100)  
   Switching a gym from lb to kg or back replaces its saved range with a gym-type preset. The picker can offer weights the gym does not have, and switching back later does not restore the confirmed rack. A user can select and log a weight based on that incorrect inventory.  
   **Exact fix:** Preserve confirmed racks with their units. Require confirmation of the actual rack before offering weights in a newly selected unit, and restore the previously confirmed rack when switching back.

3. **MAJOR — STILL OPEN, uncertain: Finish may omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:108](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:108)  
   A tap marks the row locally before its submission is registered in IndexedDB. If another context finishes in that interval and cannot see the draft, the finished workout may omit the set; the delayed submission then encounters an ended workout. This is a source-traced race, **not reproduced in this review**.  
   **Exact fix:** Register submissions under the same cross-context session lock as Finish while checking that the workout is active. Keep the row pending until registration succeeds; if Finish wins, retain the values and tell the user the set was not accepted.

4. **MAJOR — STILL OPEN: An unvisited exercise demo can be unavailable offline.**  
   [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the offline precache, and background warming covers the current plan. After losing signal, a user choosing an unvisited Quick exercise outside that plan can lack its form demo.  
   **Exact fix:** Download the eligible Quick and exercise-selection demo frames for offline use, show download readiness, and retry incomplete downloads.

The load constructors I traced retain the unit and relevant bar or machine base, plates, collar weight, side count and stack add-on in saved loads. Plate inventory records enabled **sizes**, not quantities, so the app cannot verify that enough physical plates are available; the inventory controls themselves are not marked built in the work queue.

This was a read-only source review. I checked the relevant prior reports and current code, but did not run the app or tests or reproduce the flows on an iPhone. No files were edited.