STATUS: HANDLED by Claude Dec 28: nothing new; all five are on the open list (reports/codex/open-bugs-1201.md). (2) the deck's extra moves offline is question 9 for G in PLAN.

I found five issues in completed functionality, all **STILL OPEN** in checkout `6dbb33f9`. The offline-demo finding is narrower than in earlier reports: the app now warms the active gym’s ordinary exercise photos, but not all extra deck moves.

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Answers are keyed by exercise rather than physical machine, and an unanswered cable exercise can inherit a shared answer. If two stations for the same exercise have different starting resistance or plate arrangements, the displayed and saved load can be wrong.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask for confirmation before using an inherited cable answer.

2. **MAJOR — STILL OPEN: Some unvisited Quick deck demos can be unavailable offline.**  
   [gymPhotoWarm.ts:1](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:1), [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187)  
   Photos are excluded from the app precache. Background warming now covers the active gym’s ordinary eligible moves, but extra deck moves are loaded only when a deck is open. A card never shown online can therefore lack its demo in a basement, contrary to SPEC §0’s offline requirement.  
   **Fix:** Include eligible extra deck demo frames in the offline download, expose download readiness and retry, and test an unvisited extra card after disconnecting. PLAN records the extra download scope as a decision for G.

3. **MINOR — STILL OPEN: Undo can replace a newer profile photo.**  
   [YouHeader.tsx:47](/Users/rabah/projects/anygym/src/screens/settings/YouHeader.tsx:47), [useYou.ts:24](/Users/rabah/projects/anygym/src/hooks/useYou.ts:24)  
   If the user removes a photo, chooses a new one and then taps the earlier removal’s Undo, the unconditional save replaces the new photo with the old one.  
   **Fix:** In a transaction, restore the removed photo only if the photo row is still absent. Otherwise keep the newer photo and tell the user Undo did not replace it.

4. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts are assigned the gym’s current city. Changing the city can incorrectly create or suppress a first-visit result on a later Finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

5. **MINOR — STILL OPEN, impact uncertain: History and workout awards load every saved run’s route.**  
   [runs.ts:58](/Users/rabah/projects/anygym/src/db/runs.ts:58), [finishEarned.ts:48](/Users/rabah/projects/anygym/src/db/finishEarned.ts:48)  
   These reads materialize full run records, including GPS points, when summary facts would suffice. A large archive could make History or the workout finish screen slow or memory-heavy. I have **not measured the impact on an iPhone**, so I cannot confirm how severe it is in practice.  
   **Fix:** Store and migrate lightweight run summaries separately, include them in backup and restore, and load route points only for screens that need them.

This was a targeted, read-only source review. I consulted relevant earlier reports and checked their findings against the current source, but did not read every report in the archive, run the app or tests, inject storage failures, or verify layouts on a physical iPhone. No files were edited.