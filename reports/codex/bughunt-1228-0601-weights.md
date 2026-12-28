STATUS: HANDLED by Claude Dec 28: nothing new to fix now. (1) machine settings per station and (2) run summaries are on the open list for v1.1 (reports/codex/open-bugs-1201.md, Dec 27 line; both need a stored-shape change); (4) the gym city is on the list (Dec 25 line); (3) the profile photo Undo is added to the list today.

I found four issues in completed features that remain open in this checkout. The first can cause the app to calculate and save the wrong lifted weight.

1. **MAJOR — STILL OPEN: Machine settings can describe a different physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Machine settings are keyed by exercise, so two stations for the same exercise share starting resistance, side count, or stack settings even when they differ. An unanswered cable exercise can also inherit a shared cable setting. The app can consequently show and save a load calculated for the wrong machine.  
   **Exact fix:** Give each physical station a stable gym-specific ID, let the user select the station, and associate its settings and saved loads with that ID. Require confirmation before applying a legacy shared cable answer.

2. **MAJOR — STILL OPEN: A large run history loads every route into memory.**  
   [runs.ts:58](/Users/rabah/projects/anygym/src/db/runs.ts:58), [finishEarned.ts:48](/Users/rabah/projects/anygym/src/db/finishEarned.ts:48)  
   History reads complete run records, and workout awards do the same even though they only need run summary facts. A long archive can make History and the workout finish screen slow or memory-heavy on a phone. The existing expected-failure tests demonstrate that an archive of 200 runs materializes 200,000 route points.  
   **Exact fix:** Store lightweight run summaries separately, migrate existing runs additively, include summaries in backup and restore, and load route points only for features that need them.

3. **MINOR — STILL OPEN: Undo can replace a newer profile photo.**  
   [YouHeader.tsx:47](/Users/rabah/projects/anygym/src/screens/settings/YouHeader.tsx:47), [profilePhoto.ts:12](/Users/rabah/projects/anygym/src/db/profilePhoto.ts:12)  
   If the user removes a photo, chooses a new one, then taps the removal’s Undo, Undo overwrites the new photo with the old one.  
   **Exact fix:** Restore the removed photo in a transaction only if the photo row is still absent. Otherwise keep the newer photo and tell the user why Undo did not replace it.

4. **MINOR — STILL OPEN: Changing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts are assigned the gym’s current city. Editing it can incorrectly produce or suppress a first-visit result on a later finish screen.  
   **Exact fix:** Snapshot the city on the session when it starts or finishes, and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

For the weight audit, the traced load constructors retain the unit and relevant bar or machine base, plates, collar weight, side count, and stack add-on in saved loads. The previously reported unit-switch rack issue and 3.125 lb display issue have fixes in this checkout, so they are excluded. Plate inventory tracks enabled **sizes**, not quantities; the app therefore cannot establish that enough physical plates are available. The quantity controls are outside the completed scope.

This was a targeted, read-only source review. I did not run the app or tests, reproduce these scenarios on an iPhone, or read every report in the archive. The required status script writes a log, so I did not run it under the read-only constraint. No files were edited.