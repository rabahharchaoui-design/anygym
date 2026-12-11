I found seven issues in completed features. All appeared in earlier reports and are **STILL OPEN** in the current source. This was a read-only source review; I did not run tests or verify the timing cases on an iPhone.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:118](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:118)  
   The submitted draft is marked before its IndexedDB mirror or Log write is guaranteed to land. If another context finishes in that interval, it can see no unresolved submission and save the workout without the set. This is a narrow source-level race; I did not reproduce it.  
   **Fix:** Register each submission while holding the session lock and checking that the workout is active. Under the same lock, make Finish reconcile registered submissions with commit and cancellation receipts and refuse unresolved ones.

2. **MAJOR — STILL OPEN: Search drops the exercises already picked in the Quick builder.**  
   [QuickScreen.tsx:213](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:213), [QuickScreen.tsx:228](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:228)  
   After adding exercises to the swipe builder, tapping “Search the list” starts or opens a workout without carrying over those picks or the chosen minutes. The lifter must rebuild the selection.  
   **Fix:** Pass the builder’s kept exercises and time budget into the workout before opening the search picker, preserving their order and prescriptions.

3. **MAJOR — STILL OPEN: Up next can ignore saved restrictions after a read error.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32)  
   The recommendation checks whether profile and training reads are ready, but not whether they failed. A failed profile read can be treated as an empty profile, so ideas can include exercises excluded by the lifter’s “Go easy on” choices.  
   **Fix:** Generate ideas only when both reads succeed. On either error, suppress the ideas and show a retry action wired to the failed read.

4. **MAJOR — STILL OPEN: The gym check can retain an invalidated dumbbell range.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:39](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:39)  
   In the gym confirmation sheet, clearing or invalidating a range field sends `undefined`, which the handler ignores. The old range remains saved and “Looks right” can remain enabled, allowing the picker to offer weights the lifter just removed. The Settings editor now handles this case; the gym check still uses the older handler.  
   **Fix:** Route an invalid or cleared range through `clearRange` in the gym check, clear the remembered range, and keep “Looks right” disabled until a valid range is saved or dumbbells are turned off.

5. **MAJOR — STILL OPEN: A recovered failed Log has no retry status on its row.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before it commits, recovery preserves the values but presents them as an ordinary pending row. The lifter may think the set was recorded. Finish does check for unresolved submissions.  
   **Fix:** Carry recovered submission status into the row and show “Not saved yet · Try again”; clear that status only when the preserved submission commits or is explicitly cancelled.

6. **MAJOR — STILL OPEN: A fastest-distance record can cross an untimed auto-pause leg.**  
   [tracker.ts:273](/Users/rabah/projects/anygym/src/lib/gps/tracker.ts:273), [efforts.ts:29](/Users/rabah/projects/anygym/src/lib/run/efforts.ts:29)  
   On leaving an auto-pause, the tracker can add distance whose time is unknown without recording a break. The record calculation then treats the points as a continuous timed stretch and can award an unsupported fastest effort.  
   **Fix:** Persist a boundary for the untimed leg and exclude any effort crossing it. Test the stored run and record calculation together.

7. **MAJOR — STILL OPEN: An unseen Quick exercise can lack its demo offline.**  
   [vite.config.ts:163](/Users/rabah/projects/anygym/vite.config.ts:163), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from precaching, and background warming covers the current plan and its permanent substitutions. After first load, a Quick exercise outside that plan may have no demo in a gym without signal, contrary to SPEC §0.  
   **Fix:** Download every eligible demo frame for offline use after first load, indicate until that download completes, and test an unseen Quick exercise outside the current plan after disconnecting.