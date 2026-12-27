STATUS: HANDLED by Claude Dec 28: nothing new. The unit switch and the rack is fixed on branch fix-rack-units (in review); the two-context Finish finding is covered by the Dec 27 checkpoint; machine settings per station and the offline demo outside the plan stay on the open list (reports/codex/open-bugs-1201.md).

I found four issues in completed functionality. All were reported earlier and remain present in the current checkout.

1. **MAJOR — STILL OPEN: Machine settings can belong to a different physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, not physical machine. Two machines used for the same exercise can have different starting resistance or loaded sides but share an answer. A cable exercise can also inherit another station’s stack setting. The displayed and saved load can therefore describe a different machine from the one used.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying an inherited cable setting.

2. **MAJOR — STILL OPEN: Changing units replaces a confirmed dumbbell rack with a preset.**  
   [equipment.ts:100](/Users/rabah/projects/anygym/src/db/equipment.ts:100)  
   Switching a gym between lb and kg replaces its saved range with a gym-type preset. The picker can offer weights the gym does not have; switching back later does not restore the confirmed rack. A user relying on the picker can select and log a weight that was unavailable.  
   **Exact fix:** Preserve confirmed racks with their units. Require confirmation of the actual rack before offering weights in the newly selected unit, and restore the previously confirmed rack when switching back.

3. **MAJOR — STILL OPEN, uncertain: Finish may omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:108](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:108)  
   A tap marks the row locally before its submission is registered in IndexedDB. If another context finishes during that interval and cannot see the draft, the workout may finish without the set; the delayed submission then encounters an ended workout. This is a source-traced race and was **not reproduced** in this review.  
   **Exact fix:** Register submissions under the same cross-context session lock as Finish while checking that the workout is active. Keep the row pending until registration succeeds; if Finish wins, retain the values and tell the user the set was not accepted.

4. **MAJOR — STILL OPEN: An unvisited exercise demo can be unavailable offline.**  
   [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the offline precache, and background warming covers the current plan. After losing signal, a user choosing an unvisited Quick exercise outside that plan can lack its form demo.  
   **Exact fix:** Download eligible Quick and exercise-selection demo frames for offline use, show download readiness, and retry incomplete downloads.

The weight paths I traced snapshot the unit and relevant bar or machine base, plates, collar weight, side count and stack add-on in the saved load. Plate inventory records enabled **sizes**, not quantities, so it cannot verify that enough physical plates are available; the inventory controls are not marked built. The earlier 3.125 lb display finding has a fix in this checkout and is excluded.

This was a read-only source review, not an exhaustive proof or an iPhone reproduction. I consulted relevant earlier reports, but did not read every report in the archive or run the app or tests. No files were edited.