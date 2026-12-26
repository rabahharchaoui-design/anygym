STATUS: HANDLED by Claude Dec 27 8:41 AM: nothing new: 1 is a product call FOR G, 2 is Codex job OBunitrack (failed twice, to requeue), 3 is fixed on integ-1226.

I found three weight issues in completed features on the current `s4-run` checkout. All were reported earlier and remain present in this source.

1. **MAJOR — STILL OPEN: Machine settings can belong to a different station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [equipment.ts:44](/Users/rabah/projects/anygym/src/db/equipment.ts:44)  
   Settings are keyed by exercise rather than physical machine. Two machines used for the same exercise can have different starting resistance or loaded sides, yet share an answer. A cable exercise can also inherit a shared cable setting without confirmation. The app can show and save a total calculated for a different station.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select the station, and associate its settings and saved loads with that ID. Require confirmation before applying an inherited cable setting. Earlier reports identify this as awaiting a product decision.

2. **MAJOR — STILL OPEN: Changing units replaces a confirmed dumbbell rack with a preset.**  
   [equipment.ts:100](/Users/rabah/projects/anygym/src/db/equipment.ts:100)  
   Switching a gym between lb and kg replaces its saved rack with the gym-type preset. The picker can offer weights the gym does not have, and switching back after the undo opportunity does not restore the original rack. A user can select and log a weight based on the wrong inventory.  
   **Exact fix:** Preserve confirmed racks with their units. Require the user to confirm the actual rack before offering weights in the newly selected unit, and restore the previously confirmed rack when switching back.

3. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96)  
   A legacy rack can contain a **3.125 lb** dumbbell. The rack formatter preserves that value, but saved-set wording and Last time cells use the general formatter and can show **3.1 lb**. The stored load remains 3.125 lb per hand.  
   **Exact fix:** Use exact-precision formatting for stored dumbbell weights in set, history and record displays. Round only values identified as approximate. A prior report says a fix exists on a held branch; it is not present in this checkout.

The load constructors reviewed retain the unit and relevant bar or machine base, plates, collars, side count and stack add-on in the saved load. Plate inventory tracks enabled **sizes**, not quantities, so it cannot establish whether enough physical plates are available; the related inventory controls are not marked complete.

This was a read-only source review, not an iPhone reproduction or a test run. I consulted recent reports and searched the archive for relevant prior findings, but did not read every historical report. The required status script could not write its log in the read-only environment. No files were edited.