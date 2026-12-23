STATUS: HANDLED by Claude Dec 23: all eight are known and tracked in reports/codex/open-bugs-1201.md (none new). A builder is fixing the contained ones now (stack pins before the increment is confirmed, a cleared dumbbell range kept, and the three minors); per-machine settings is a product change, FOR G.
The review found **eight issues still open** in built features. The most consequential weight risks are applying one machine’s settings to another and offering stack pins before their spacing is confirmed. Both can lead to a saved load that does not match the equipment used.

1. **MAJOR — STILL OPEN: Machine settings follow the exercise, not the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Two machines used for the same exercise share settings even if their starting resistance, number of loaded sides, or stack increments differ. An unanswered cable exercise can also inherit a shared cable setting. The app can therefore show and save a load calculated for a different machine.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before using inherited settings.

2. **MAJOR — STILL OPEN: Stack pins are selectable before their increment is confirmed.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:113](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:113)  
   A new stack uses the gym’s default increment and immediately offers loggable pin values. For example, the app can offer 35 lb when the physical stack goes up in 10 lb increments and has no 35 lb pin.  
   **Exact fix:** Ask the user to confirm or enter the machine’s increment before enabling pin selection. Show the gym default as a suggestion.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range during a gym check leaves the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   Incomplete range input is ignored, leaving the previous range saved. “Looks right” can remain enabled, and the workout picker can offer weights from the old rack.  
   **Exact fix:** Clear the saved and remembered range when input becomes incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are turned off.

4. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the row before its IndexedDB journal registration completes. If another tab or app context finishes the workout in that interval, Finish can miss the submission and save without the set. This race is **source-traced; I did not reproduce it on a phone**.  
   **Exact fix:** Register submissions under the same cross-context session lock as Finish and verify the workout is active while holding it. Keep the row pending until registration succeeds; if Finish wins, retain its values and tell the user it was not accepted. Provide equivalent coordination where Web Locks is unavailable.

5. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before the set commits, recovery retains its values but displays an ordinary unchecked row. The user may believe the earlier tap saved it; the set is absent unless retried.  
   **Exact fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after commit or explicit cancellation.

6. **MINOR — STILL OPEN: A valid dumbbell weight can be displayed as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   The range validator accepts a 2.5–3.75 lb rack with 0.625 lb steps, which includes a 3.125 lb dumbbell. The load retains 3.125 lb per hand, but the formatter displays **3.1 lb** as though exact.  
   **Exact fix:** Display accepted rack weights exactly, or restrict accepted precision to what the formatter can show. Label rounded conversions as approximate.

7. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:25](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:25), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The set count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

8. **MINOR — STILL OPEN: Cross-unit same-weight comparisons depend on argument order.**  
   [compare.ts:30](/Users/rabah/projects/anygym/src/lib/load/compare.ts:30)  
   The comparison tolerance is 0.01 in the first load’s unit. For example, 100.01 lb and 45.37 kg can compare as the same resistance in one order and different in the other, affecting rep records and progression decisions.  
   **Exact fix:** Convert both values to one fixed unit before applying a fixed tolerance, and test both argument orders.

The traced load constructors preserve the unit, bar or machine base, plates, collars, side count and stack add-ons in saved loads. Plate inventory tracks enabled **sizes**, not quantities, so it cannot verify that enough plates are present; I did not count that as a defect because the specification describes size toggles and the related controls are not marked built.

This was a read-only source review against the specification, completed plan items and earlier reports. I did not run the app or tests, inject storage failures, or test on a physical iPhone. No files were edited.