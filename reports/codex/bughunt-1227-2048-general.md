STATUS: HANDLED by Claude Dec 27: nothing new, all five are on the open list (reports/codex/open-bugs-1201.md, Dec 27 lines). Finding 1 (a unit switch replaces the confirmed dumbbell rack) is being fixed now on branch fix-rack-units; the others stay open.

I found five issues in completed features. All were reported earlier and are **STILL OPEN** in the current source.

1. **MAJOR — STILL OPEN: Changing units replaces the confirmed dumbbell rack.** [equipment.ts](/Users/rabah/projects/anygym/src/db/equipment.ts:100)  
   Switching a gym from lb to kg or back replaces its saved range with a preset. The picker can offer dumbbells the gym does not have, and switching back after the Undo opportunity does not restore the confirmed rack.  
   **Fix:** Store confirmed racks with their units. Ask the user to confirm the actual rack before offering weights in a newly selected unit, and restore the previously confirmed rack when switching back.

2. **MAJOR — STILL OPEN: Machine settings can describe a different station.** [exerciseLoad.ts](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Answers are keyed by exercise, not physical machine. Two machines for the same exercise can have different starting resistance, loaded sides or stack increments. An unanswered cable exercise can also inherit an old shared cable answer. The displayed or saved load can consequently describe the wrong station.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate settings and saved loads with that ID. Require confirmation before applying a legacy shared cable answer to a station.

3. **MAJOR — STILL OPEN: An unvisited Quick exercise can lack its demo offline.** [vite.config.ts](/Users/rabah/projects/anygym/vite.config.ts:187), [useWarmPlanPhotos.ts](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, while background warming covers the current plan. A user who loses signal and chooses an unvisited Quick exercise outside that plan can see no form frames, contrary to SPEC 0.  
   **Fix:** Download the approved frames needed by Quick and exercise selection for offline use, show whether the download is ready, and retry incomplete downloads.

4. **MAJOR — STILL OPEN: History and workout awards load every saved run’s full route.** [runs.ts](/Users/rabah/projects/anygym/src/db/runs.ts:58), [finishEarned.ts](/Users/rabah/projects/anygym/src/db/finishEarned.ts:48)  
   These reads materialize full run records even when they need only summary facts. A long archive can make History and the workout finish screen slow or memory-heavy on a phone. The unnecessary reads are confirmed in source; **I did not measure their impact on an iPhone**.  
   **Fix:** Maintain lightweight run summaries separately, migrate existing runs additively, include summaries in backup and restore, and load route points only when needed.

5. **MINOR — STILL OPEN: Undo can overwrite a newer profile photo.** [useYou.ts](/Users/rabah/projects/anygym/src/hooks/useYou.ts:24), [profilePhoto.ts](/Users/rabah/projects/anygym/src/db/profilePhoto.ts:12)  
   If a new photo is saved after a removal but before its Undo is used, Undo unconditionally replaces the newer photo with the removed one.  
   **Fix:** Restore the old photo in a transaction only if the photo row is still absent. Otherwise keep the newer photo and tell the user it was not replaced.

This was a read-only source review. I did not run the app or test suites, inject storage failures, or test on a physical iPhone. No files were edited.