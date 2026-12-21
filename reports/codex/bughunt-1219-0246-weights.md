I found **six issues** in completed features. All were reported earlier and remain present in the current source. The first three can lead to a workout being logged against equipment settings that do not match the equipment used.

1. **MAJOR — STILL OPEN: Settings identify an exercise, not the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Two machines used for the same exercise share a starting resistance, plate-side count or stack increment. If they differ, the app can show and save a load calculated for the other machine. A cable exercise can also inherit a shared cable setting.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID; let the user select it; and associate its settings and saved loads with that ID. Require confirmation before using an inherited setting.

2. **MAJOR — STILL OPEN: Stack increments are assumed without first-use confirmation.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   The selector offers pins using the gym default while the question is closed. On a stack marked in 10 lb increments, it can offer and save a 35 lb pin that does not exist.  
   **Exact fix:** Require the user to confirm or enter the machine’s increment before offering loggable pins. Present the gym default as a suggestion.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range during a gym check leaves the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   Incomplete or invalid range input is ignored, leaving the previous range saved. “Looks right” can remain enabled, and the workout picker can offer weights from that old rack.  
   **Exact fix:** Clear the saved and remembered range when the input becomes incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

4. **MINOR — STILL OPEN: A valid dumbbell weight can display as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   A valid rack from 2.5 to 3.75 lb in 0.625 lb steps includes a 3.125 lb dumbbell. The load retains 3.125 lb per hand, but the formatter displays **3.1 lb**.  
   **Exact fix:** Display accepted rack weights exactly, or restrict input to the precision the app can display. Reserve rounding for values explicitly identified as approximate.

5. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The displayed set count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can therefore read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or label it explicitly as the best normal work set.

6. **MINOR — STILL OPEN: Cross-unit same-weight comparisons depend on argument order.**  
   [compare.ts:30](/Users/rabah/projects/anygym/src/lib/load/compare.ts:30)  
   The tolerance is 0.01 in the first load’s unit. For example, 100.01 lb and 45.37 kg can be considered the same resistance in one order and different in the other, changing rep-record or progression decisions.  
   **Exact fix:** Convert both values to one fixed unit before applying a fixed tolerance, and test both argument orders.

The reviewed load constructors snapshot the unit, bar or machine base, plates, collars, side count and stack add-ons. Pending plate selections are checked against the current unit and enabled plate sizes before being rebuilt. PLAN explicitly lists plate-inventory controls, collars and editable standard bar weights as **not built**, so I have not reported those omissions as completed-feature defects.

This was a read-only source review; I did not run the app or tests or verify behavior on a physical iPhone. No files were edited.