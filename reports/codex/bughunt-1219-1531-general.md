I found **nine issues** in completed features. All were reported earlier and remain present in the reviewed source. The cross-context and update races are source-traced; I did not reproduce them on a physical iPhone.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the draft before its durable journal entry is registered. If another tab finishes during that interval, Finish can save the workout without the set.  
   **Fix:** Register submissions under the same cross-context session lock as Finish, verify the workout is active under that lock, and keep the row visibly pending until registration succeeds. If Finish wins, preserve the values and explain that the Log was not accepted. Provide equivalent coordination where Web Locks are unavailable.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS closes the app after the submission reaches the journal but before the set commits, recovery retains the values but presents an ordinary unchecked row. The user may believe the earlier tap saved it; it remains absent from history unless retried.  
   **Fix:** Carry recovered submission status into the displayed row, show “Not saved yet · Try again,” and retry the preserved submitted payload. Clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts after an update is applied but before the takeover callback checks activity, the new service worker can remove old cached files while the page defers reloading. A later lazy-loaded screen, including Finish, can fail to load.  
   **Fix:** Coordinate workout and run starts with update application so they cannot cross the takeover boundary. Preserve required old assets until the session can safely move to the new version, and test a start between application and takeover.

4. **MAJOR — STILL OPEN: Machine settings can belong to a different physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine; cable exercises can also inherit a shared answer. Two machines used for the same exercise can therefore share a starting resistance, side count or stack increment even when they differ, producing an incorrect logged load.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate settings and saved loads with that ID. Require confirmation before using an inherited setting.

5. **MAJOR — STILL OPEN: Stack increments are used before confirmation.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   The selector offers pins using the gym default while its question starts closed. On a stack marked in 10 lb increments, it can offer and save a 35 lb pin that does not exist.  
   **Fix:** Require the user to confirm or enter the machine’s increment before offering loggable pins. Present the gym default as a suggestion.

6. **MAJOR — STILL OPEN: Clearing a dumbbell range during a gym check can retain the old rack.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   Incomplete or invalid range input is ignored, so the previous range remains saved and “Looks right” can remain enabled. The workout picker can then offer weights from the old rack.  
   **Fix:** Clear the saved and remembered range when input becomes incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

7. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the precache, and background warming covers the current plan and permanent substitutions. A Quick exercise outside that plan can lack its demo after the phone loses signal, contrary to SPEC §0.  
   **Fix:** Make eligible demo frames available offline after first load, with a clear download-readiness state. Test an unseen Quick exercise outside the current plan after disconnecting.

8. **MINOR — STILL OPEN: A valid dumbbell weight can display as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A valid rack from 2.5 to 3.75 lb in 0.625 lb steps includes a 3.125 lb dumbbell. The saved value is 3.125 lb per hand, but the formatter displays **3.1 lb**.  
   **Fix:** Display accepted rack weights exactly, or restrict input to the precision the app can display. Reserve rounding for values explicitly identified as approximate.

9. **MINOR — STILL OPEN: VoiceOver cannot read the Quick builder’s muscle coverage.**  
   [TimeMeter.tsx:28](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28), [MuscleMap.tsx:335](/Users/rabah/projects/anygym/src/components/muscles/MuscleMap.tsx:335)  
   The coverage map is hidden from assistive technology and the builder supplies no equivalent muscle list. A VoiceOver user cannot review the coverage of exercises added so far.  
   **Fix:** Provide an accessible text equivalent derived from the same confirmed coverage data, update it after Add and Undo, and say when coverage is unknown.

This was a read-only source review. I did not run the app or tests, inject storage failures, or verify the flows on an iPhone. The required status command ran, but its attempt to write a log was denied by the read-only environment.