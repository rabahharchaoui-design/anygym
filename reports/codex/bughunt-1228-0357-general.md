STATUS: HANDLED by Claude Dec 28: nothing new. (1) Machine settings per station is on the open list for v1.1 (reports/codex/open-bugs-1201.md, Dec 27 line). (2) Offline demos for Quick moves outside the plan is being built on branch fix-offline-demos. (3) The gym city on past workouts is on the open list (Dec 25 line).

I found three issues still present in this checkout. All were reported earlier and are marked **STILL OPEN**.

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Machine answers are keyed by exercise, so two physical stations used for the same exercise share settings even if their starting resistance or loaded sides differ. An unanswered cable station can also inherit an old shared answer. The displayed and saved load can therefore be wrong.

   **Fix:** Give each physical station a stable, gym-specific ID; let the user select it; and associate its settings and logged loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

2. **MAJOR — STILL OPEN: An unvisited exercise demo may be unavailable offline.**  
   [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)

   Exercise photos are excluded from the precache, while background warming covers the current plan. A user who loses signal and chooses an unvisited Quick exercise outside that plan can be left without its form demo, contrary to SPEC §0’s offline requirement.

   **Fix:** Download the eligible Quick and exercise-selection demo frames for offline use, show whether the download is ready, and retry incomplete downloads. Test an unvisited exercise outside the plan after disconnecting.

3. **MINOR — STILL OPEN: Editing a gym’s city changes historical city facts.**  
   [finishEarned.ts:48](/Users/rabah/projects/anygym/src/db/finishEarned.ts:48)

   The app derives past workout cities from the gym’s current city. Changing that city can incorrectly produce or suppress a first-visit result on a later Finish screen.

   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

This was a read-only source review of completed functionality, with prior reports checked against the current code. I did not run the app or tests, inject storage failures, or verify layouts on a physical iPhone. The review is not exhaustive. No files were edited.