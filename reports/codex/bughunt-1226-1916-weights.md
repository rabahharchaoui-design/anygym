STATUS: HANDLED by Claude Dec 26 11:16 PM: nothing new. Crash screen and 3.125 lb wording are fixed on the held branch integ-1226 (Codex reads s4-run); unit rack is Codex job OBunitrack; the rest are product calls FOR G on PLAN or the two-context case, not reproduced.

I found four issues in completed features. The first three can lead to an incorrect weight being offered, saved, or displayed; the fourth is an unverified saving race.

1. **MAJOR — STILL OPEN: Machine settings can belong to a different station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings identify an exercise rather than a physical machine. Two machines for the same exercise can have different starting resistance or loaded sides, so the displayed and saved total can describe the wrong machine. A cable exercise can also inherit a shared cable setting without confirmation.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID, let the user select it, and associate settings and saved loads with it. Require confirmation before applying an inherited cable setting.

2. **MAJOR — STILL OPEN: Changing units replaces the confirmed dumbbell rack with a preset.**  
   [equipment.ts:100](/Users/rabah/projects/anygym/src/db/equipment.ts:100)  
   Switching a gym from lb to kg or back replaces its saved rack with a gym-type default. The picker can then offer weights the gym does not have, and switching back after the undo opportunity does not restore the original rack. A user can select and log a weight based on that incorrect inventory.  
   **Exact fix:** Preserve confirmed racks with their units. Ask the user to confirm the actual rack before offering weights in the newly selected unit, and restore the previously confirmed rack when switching back.

3. **MAJOR — STILL OPEN, uncertain: Finish may omit a set checked in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A check can appear before its submission is registered durably. If another context finishes in that interval and cannot see the draft, the workout may finish without the set; the delayed submission then encounters an ended workout. This is source-traced and **not reproduced**.  
   **Exact fix:** Register submissions under the same cross-context session lock as Finish, while checking that the workout is active. Keep the check pending until registration succeeds; if Finish wins, retain the values and tell the user the set was not accepted.

4. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a **3.125 lb** dumbbell. The rack formatter preserves that weight, but saved-set wording and Last time cells can show **3.1 lb**.  
   **Exact fix:** Use exact-precision formatting for stored dumbbell weights in set, history, and record displays. Round only values identified as approximate.

The load constructors I traced retain the unit and relevant bar or machine base, plates, collar weight, side count, and stack add-on in the saved load. Plate inventory records enabled **sizes**, not quantities, so it cannot verify that enough physical plates are available; the specification describes size toggles and the related inventory controls are not marked built.

This was a read-only source review. I consulted recent reports and searched the archive for relevant prior findings, but did not read every historical report, run the app or tests, or reproduce the flows on an iPhone. No files were edited.