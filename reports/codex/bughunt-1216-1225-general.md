I found eight user-impacting issues in completed features. All were reported previously and remain open in the source reviewed. The cross-context and update races are source-traced; I did not reproduce them on an iPhone.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:116](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:116)  
   A Log tap marks the row before its submission is registered in IndexedDB. If another context finishes in that interval, the workout can be saved without the checked set.  
   **Fix:** Admit each submission under the same cross-context session lock as Finish. Check that the workout is active and durably register the payload before releasing the lock. Keep the row pending until registration succeeds, and refuse Finish while a submission remains unresolved.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS closes the app after a submission reaches the journal but before the set commits, recovery retains its values but shows an ordinary unchecked row. The lifter may think their earlier tap saved it, although it is absent from history.  
   **Fix:** Carry the recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved payload and clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts between update application and the takeover check, the new worker can remove old cached files while the page postpones its reload. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB.  
   **Fix:** Coordinate workout start and update application so they cannot cross that boundary. If takeover has already occurred, reload safely into the new version with durable workout state restored. Add an integration test for that ordering.

4. **MAJOR — STILL OPEN: Machine settings can describe the wrong physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:59](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Settings are keyed by exercise, so two stations used for the same exercise share answers even if their increments, starting resistance or plate sides differ. An unanswered cable station can also inherit a shared answer. The picker can show and save a load that does not describe the machine used.  
   **Fix:** Give physical machines stable gym-specific IDs, let the user select the station, and associate settings and saved loads with that ID. Ask for unknown settings instead of treating another station’s answer as confirmed.

5. **MAJOR — STILL OPEN: The first stack increment is assumed.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   A new stack uses the default increment without opening the first-use question required by SPEC §5.3. On a 10 lb stack, the picker can offer and save 35 lb even though that pin is unavailable.  
   **Fix:** Open the increment question when the machine has no confirmed answer. Treat the default as a suggestion and require confirmation or entry before offering loggable pins.

6. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:31](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:31)  
   In the gym check, an incomplete range is ignored, leaving the old range saved and potentially leaving “Looks right” enabled. The picker can then offer weights from the previous rack.  
   **Fix:** Clear the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are turned off.

7. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:164](/Users/rabah/projects/anygym/vite.config.ts:164), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from precaching, and background warming covers the current plan and its permanent substitutions. An unseen Quick exercise outside that plan can have no demo in a basement, contrary to SPEC §0’s offline requirement.  
   **Fix:** Make eligible demo frames available offline after first load. Test an unseen Quick exercise outside the current plan after disconnecting.

8. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The displayed count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set and a 60 lb × 8 drop set can therefore read “2 sets · best 50 lb × 8.”  
   **Fix:** Select the best from the same non-warm-up sets included in the count, or label it explicitly as the best normal work set.

This was a read-only source review; I did not edit files, run tests, or visually verify small-iPhone layouts or VoiceOver. Earlier findings about Quick builder search losing its selections and VoiceOver hold controls now have preservation and accessible activation paths, so I have not repeated them.