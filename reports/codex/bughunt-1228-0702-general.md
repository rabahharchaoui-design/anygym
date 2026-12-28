STATUS: HANDLED by Claude Dec 28: nothing new. (1) is review minor 4 of the draft warning fix, on the open list (two tabs needed; a Home Screen app is one copy); (3) the gym's demos are saved since today's merge, the deck's extra moves are question 9 for G in PLAN; (2), (4), (5), (6) are on the open list.

I found six issues in completed features on checkout `93fbdece`. All were reported earlier and are **STILL OPEN** in this checkout.

1. **MAJOR — STILL OPEN: Unsaved values can lose their warning after a workout ends in another tab.**  
   [draftAutoRetry.ts:104](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:104), [draftAutoRetry.ts:144](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:144)  
   If both stores refuse a typed draft and another tab finishes the workout, the retry treats the workout as over and clears the unsaved warning. If that finish is then undone, this tab can still hold the values only in memory without warning the user. Closing the app could lose them. This is a source-traced, two-tab failure case; I did not reproduce it.  
   **Fix:** Do not call `draftsSettled` merely because the workout ended. Keep the warning and values until they are durably saved or explicitly discarded; handle a restored workout by retrying safely. Add a two-context test covering storage failure, Finish, Undo and restart.

2. **MAJOR — STILL OPEN: Machine settings can describe the wrong physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine. Two stations for the same exercise can have different starting resistance or loaded sides, while an unanswered cable exercise can inherit a shared cable answer. The displayed and saved load can therefore be wrong.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Require confirmation before applying a legacy shared cable answer.

3. **MAJOR — STILL OPEN: Exercise demos can be missing offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [gymPhotoWarm.ts:1](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:1)  
   Exercise photos are excluded from the precache. The app now warms the active gym’s photos in the background, but a user can go offline before that completes, and the extra deck moves are not saved ahead. An unvisited Quick exercise can consequently lack its form demo, contrary to SPEC §0.  
   **Fix:** Include all eligible Quick and exercise-selection frames in an offline download, show whether it is ready, and retry incomplete downloads. Test an unvisited move after disconnecting, including the deck’s extra moves.

4. **MAJOR — STILL OPEN: History and workout awards load every saved run’s route.**  
   [runs.ts:58](/Users/rabah/projects/anygym/src/db/runs.ts:58), [finishEarned.ts:48](/Users/rabah/projects/anygym/src/db/finishEarned.ts:48)  
   These reads materialize complete run records even where only summary facts are needed. A large archive can make History and the workout finish screen slow or memory-heavy. The unnecessary reads are confirmed in source; their impact on an iPhone was not measured in this review.  
   **Fix:** Maintain lightweight run summaries separately, migrate existing runs additively, include summaries in backup and restore, and load route points only when needed.

5. **MINOR — STILL OPEN: Undo can overwrite a newer profile photo.**  
   [YouHeader.tsx:47](/Users/rabah/projects/anygym/src/screens/settings/YouHeader.tsx:47), [profilePhoto.ts:12](/Users/rabah/projects/anygym/src/db/profilePhoto.ts:12)  
   If the user removes a photo, chooses a new one and then taps the removal’s Undo, the old photo replaces the new one.  
   **Fix:** Restore the removed photo in a transaction only if the photo row is still absent. Otherwise preserve the newer photo and explain why Undo could not restore the old one.

6. **MINOR — STILL OPEN: Changing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts are assigned the gym’s current city. Editing that city can incorrectly produce or suppress a first-visit result on a later finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

This was a read-only source review, not an exhaustive proof. I consulted relevant prior reports, but did not read every report in the archive, run tests, inject failures, or verify layouts on an iPhone. The previously reported unit-switch rack, edge-swipe, reduced-motion drag, and draft-warning issues have fixes in this checkout and are excluded. No files were edited.