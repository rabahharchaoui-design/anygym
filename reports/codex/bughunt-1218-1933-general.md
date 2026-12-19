I found **seven major and two minor issues** in completed features. All were reported earlier and remain open in the current source. The timing races are source-traced; I have not reproduced them on a physical iPhone.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:108](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:108)  
   A Log tap marks the row before its IndexedDB journal entry is registered. If another context finishes the workout in that interval, the workout can finish without that set.  
   **Fix:** Admit submissions under the same cross-context session lock as Finish. Under that lock, verify the session is active and durably register the submitted payload. Keep it visibly pending until registration succeeds; if Finish wins, preserve the values and report that the set was not accepted. Provide equivalent coordination where Web Locks are unavailable.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS closes the app after the submission reaches the journal but before the set commits, recovery retains its values but displays an ordinary unchecked row. The user may believe the earlier tap saved it; the set stays out of history unless retried.  
   **Fix:** Carry recovered submission status into the displayed row, show “Not saved yet · Try again,” and retry the preserved submitted payload. Clear the warning only when the write commits or the user explicitly cancels it.

3. **MAJOR — STILL OPEN: An update takeover can interrupt an active workout.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:106](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:106)  
   If a workout starts after an update is applied but before the takeover callback checks activity, the new service worker can remove old cached files while the page defers its reload. A subsequent lazy-loaded screen, including Finish, can fail to load.  
   **Fix:** Coordinate workout and run starts with update application so those operations cannot cross the takeover boundary. Preserve the old version’s required assets until the active session can safely move to the new version, and test a start between update application and takeover.

4. **MAJOR — STILL OPEN: Machine settings can be applied to a different physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, rather than by physical machine; cable exercises can also inherit a shared cable answer. Two machines used for the same exercise can therefore share a starting resistance, side count, or stack increment even when they differ. The picker can calculate or save an incorrect load.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user choose it, and associate its settings and saved loads with that ID. Treat inherited settings as unconfirmed until the user verifies them.

5. **MAJOR — STILL OPEN: The stack increment is used before the user confirms it.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   The selector uses the gym default while its first-use question starts closed. For example, on a 10 lb stack it can offer and save a 35 lb pin that does not exist. SPEC §5.3 calls for asking on first use.  
   **Fix:** Require confirmation or entry of the machine’s increment before offering loggable pins. Show the default as a suggestion, not a confirmed machine property.

6. **MAJOR — STILL OPEN: Clearing a dumbbell range during a gym check can retain the old rack.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   An incomplete or invalid range is ignored in the gym check, so the old range remains saved and “Looks right” can stay enabled. The picker can subsequently offer weights from the old rack.  
   **Fix:** Clear the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

7. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the app precache, and background warming covers the current plan and permanent substitutions. After going offline, a Quick exercise outside that plan can lack its demo, contrary to SPEC §0’s offline requirement.  
   **Fix:** Make all eligible demo frames available offline after first load, with a clear readiness state while downloading. Test an unseen Quick exercise outside the current plan after disconnecting.

8. **MINOR — STILL OPEN: A valid custom dumbbell weight can be displayed as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   A valid rack from 2.5 to 3.75 lb in 0.625 lb steps includes a 3.125 lb dumbbell. The app saves that value but displays **3.1 lb**.  
   **Fix:** Display valid user-entered and generated rack weights exactly. Use rounded formatting only for values explicitly identified as approximate.

9. **MINOR — STILL OPEN: VoiceOver cannot read the Quick builder’s muscle coverage.**  
   [TimeMeter.tsx:28](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28), [MuscleMap.tsx:335](/Users/rabah/projects/anygym/src/components/muscles/MuscleMap.tsx:335)  
   The coverage map is hidden from assistive technology and the builder supplies no equivalent muscle list. A VoiceOver user cannot review the coverage of exercises added so far.  
   **Fix:** Provide an accessible text equivalent derived from the same confirmed coverage data, update it after Add and Undo, and say when coverage is unknown.

This was a read-only source review; I did not edit files or run the test suite. The required status command ran, but its attempt to write a log was denied by the read-only environment.