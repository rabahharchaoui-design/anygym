I found five issues in completed features. All were reported earlier and remain open in the current source.

1. **MAJOR — STILL OPEN: Machine settings do not identify the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:59](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Settings are keyed by exercise rather than by the machine used. Two machines used for the same exercise can have different starting resistance, side counts, or stack increments, yet share an answer. An unanswered cable exercise can also inherit an older shared cable setting. The app can consequently offer or save a weight that does not describe the lift.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID; let the user select it; and associate its settings and saved loads with that ID. Ask for unknown settings instead of treating another station’s answer as confirmed.

2. **MAJOR — STILL OPEN: Clearing the dumbbell range during a gym check retains the old rack.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:31](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:31)  
   Clearing a field or entering an invalid range produces an undefined value that the editor ignores. The old range remains saved, “Looks right” can remain enabled, and the workout picker can offer weights from the old rack.  
   **Exact fix:** Clear both the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

3. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:116](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:116)  
   A tap marks the row submitted before its IndexedDB registration completes. If another context finishes the workout in that interval, Finish can miss the submission and save without the checked set. This is a **source-traced race**, not one I reproduced on an iPhone.  
   **Exact fix:** Admit and durably register each submission under the same cross-context session lock as Finish, after verifying the workout is active. Keep the row visibly pending until registration succeeds; have Finish refuse unresolved submissions and preserve their state for Finish Undo.

4. **MAJOR — STILL OPEN: A recovered failed Log looks like an ordinary unchecked row.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:239](/Users/rabah/projects/anygym/src/lib/setTable.ts:239)  
   If the app closes after a Log is journaled but before it commits, recovery retains the values, but the row returns unchecked without explaining that the submission still needs a retry. The lifter may believe the set was recorded when it is absent from history. Finish does detect unresolved rows.  
   **Exact fix:** Carry recovered submission status into the row UI and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after it commits.

5. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The displayed set count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can therefore read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or label the selection explicitly as the best normal work set.

The load constructors retain the unit, bar or machine base, plates, side count, collars, and stack add-ons in saved records. The inventory records enabled plate sizes, not quantities, so it cannot establish whether enough plates are physically present; the spec calls for size toggles, so I have not counted that limitation as a defect. Earlier reports of a wrong-unit dumbbell cache and a failed retry displaying a different rebuilt load have corresponding fixes in the current source.

This was a read-only source review. I did not edit files, run the test suite, or reproduce the timing cases on a phone.