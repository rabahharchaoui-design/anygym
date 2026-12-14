I found **10 issues in completed features**. All were reported earlier and remain **STILL OPEN** in the source reviewed. The concurrency and failure scenarios are source-traced; I did not reproduce them on an iPhone or inject storage failures.

1. **MAJOR — STILL OPEN: Ending a run can lose activity while the save is pending.**  
   [runEngine.ts:336](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:336), [runEngine.ts:321](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:321)  
   End captures a snapshot and waits for storage while the live controls remain usable. If the runner resumes during a slow save, the earlier snapshot can replace the live run when the save completes, losing subsequent activity.  
   **Fix:** Mark the engine as ending synchronously and disable Pause, Resume, and End until the save succeeds or fails. Test a held finish write followed by an attempted resume.

2. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the draft before its durable journal registration. If another context finishes the workout in that interval, Finish can save without the set; the delayed Log then encounters an ended workout. This is a timing-dependent risk, not a device reproduction.  
   **Fix:** Admit submissions under the same cross-context session lock as Finish: verify the workout is active and durably register the submitted payload before releasing the lock. Keep the row pending until admission succeeds and preserve unresolved submissions for retry and Finish Undo.

3. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS closes the app after a submission reaches the journal but before its set commits, recovery retains the values but presents an ordinary unchecked row. The user may assume the earlier Log succeeded, though the set is absent from history.  
   **Fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after its write commits.

4. **MAJOR — STILL OPEN: A failed initial run save is silent.**  
   [runEngine.ts:307](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:307)  
   If the first save fails even after its retry, the engine marks the run dirty but does not show the autosave warning until a later save fails. A runner can leave before that retry believing the run is safely stored.  
   **Fix:** Set `autosaveFailed` when the initial save fails, retain the retry behavior, and test that the warning appears immediately.

5. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts after update application but before the takeover check, the new worker can remove old cached files while the page postpones its reload. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB.  
   **Fix:** Coordinate workout start and update application so they cannot cross this boundary. If takeover has already happened, safely reload into the new version with durable workout state restored. Test that exact ordering.

6. **MAJOR — STILL OPEN: Editing an old import’s note can duplicate its workout.**  
   [anygymImportV1.ts:188](/Users/rabah/projects/anygym/src/lib/import/anygymImportV1.ts:188), [importPlan.ts:289](/Users/rabah/projects/anygym/src/lib/import/importPlan.ts:289)  
   A session imported by the prior version with a set note of “Slow” can be imported again if the file’s note changes to “Controlled.” The stored old hash contains the old note, while the compatibility hash uses the new note.  
   **Fix:** Add migration-safe identity matching for old imports, holding a session for review when its identity cannot be established. Test an old-version import followed by a note edit and re-import.

7. **MAJOR — STILL OPEN: Skipping one import entry can hide another unimported session.**  
   [importPlan.ts:281](/Users/rabah/projects/anygym/src/lib/import/importPlan.ts:281)  
   If two differently named sessions collide under an old hash, and the previously imported one is skipped, the remaining session can be labeled “Already imported” and omitted even though it was never saved.  
   **Fix:** Determine old-hash ambiguity using all colliding source sessions before applying skips. Hold selected sessions whose identity is ambiguous rather than calling them imported.

8. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [GymCheck.tsx:31](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:31), [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47)  
   An incomplete range is ignored in the gym check. Because the old range remains saved, “Looks right” can stay enabled and the weight picker can offer dumbbells from the previous rack.  
   **Fix:** Route an incomplete or invalid range through `clearRange`, clear the remembered range, and disable confirmation until a valid range is saved or dumbbells are turned off.

9. **MAJOR — STILL OPEN: Machine settings can describe the wrong physical machine.**  
   [exerciseLoad.ts:57](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:57), [gyms.ts:59](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Settings are keyed by exercise rather than physical station. Two stations used for the same exercise can have different increments or starting resistance, and an unanswered cable station can inherit a shared answer. The picker can offer a weight unavailable on the machine being used.  
   **Fix:** Give physical machines stable gym-specific IDs, allow the user to select one, and associate settings and saved loads with that ID. Ask for unknown settings instead of treating another station’s answer as confirmed.

10. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
    [vite.config.ts:164](/Users/rabah/projects/anygym/vite.config.ts:164), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
    Demos are excluded from the app precache, while background warming covers the current plan and permanent substitutions. An unseen Quick exercise outside that plan can therefore have no demo in a basement, contrary to SPEC §0.  
    **Fix:** Make all eligible demo frames available offline after first load, and test an unseen Quick exercise outside the current plan after disconnecting.

The previously reported loss of swipe-builder selections on “Search the list” appears fixed in the current source, so I omitted it. I did not edit files or run tests; I also cannot claim a visual small-iPhone or VoiceOver verification from this source review.