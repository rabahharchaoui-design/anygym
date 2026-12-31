STATUS: HANDLED by Claude Dec 31 2:40 PM: all five are repeats already in reports/codex/open-bugs-1201.md (station settings and gym city need a stored-shape change, v1.1; the three two-copy items are deferred with the journal-slot change per the owner's Dec 27 answer). Nothing new to build.

I found five issues in completed functionality. All were reported earlier and are **STILL OPEN** in the current source. The first directly affects weight accuracy; the next three affect whether entered set data survives unusual cross-copy timing.

1. **MAJOR — STILL OPEN: Machine settings can produce the wrong weight.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings identify an exercise rather than a physical station. If a gym has two machines for the same exercise with different starting resistance or numbers of loaded sides, the app can use the first machine’s settings for the second and show and save the wrong total. An unanswered cable exercise can also inherit a shared cable setting without confirmation.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user choose the station, and associate its settings and each saved load with that ID. Ask before applying a legacy shared cable setting.

2. **MAJOR — STILL OPEN: Conflicting submissions can lose a set.**  
   [rowLog.ts:203](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:203), [workoutSets.ts:128](/Users/rabah/projects/anygym/src/db/workoutSets.ts:128)  
   Two open copies can submit different values for the same draft. Both journal entries use the draft ID, so one can overwrite the other; a successful save then deletes that shared entry. If the other copy closes before conflict recovery completes, its submitted values can disappear. An earlier report records a database-level reproduction; I did not repeat it.  
   **Fix:** Give each submission its own operation ID and journal entry, separate from the draft ID. Remove only the matching operation after it commits or the user discards it.

3. **MAJOR — STILL OPEN, uncertain: Finish in another copy may omit a checked set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   The row is marked submitted before journal registration, which waits until after a paint. If the durable draft write also fails and another copy finishes in that interval, Finish may see neither the draft nor its journal entry. The delayed save then encounters an ended workout. This combination remains unverified.  
   **Fix:** Coordinate Log admission and Finish across copies. Under that coordination, verify the session is active and durably register the submission before accepting the check; keep failed submissions visible as unsaved.

4. **MAJOR — STILL OPEN, uncertain: A stale draft can replace newer input in recovery storage.**  
   [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89)  
   One copy can publish an older IndexedDB snapshot to localStorage after another copy has put newer typing there but before the newer IndexedDB write commits. If iOS kills the newer copy in that interval, the latest weight or reps may be absent from both stores. I did not reproduce this timing.  
   **Fix:** Coordinate snapshot publication across copies and publish only if localStorage still has the version observed by the transaction. Preserve competing dirty rows.

5. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts derive their city from the gym’s current record. Changing it can incorrectly create or suppress a first-visit result on a later finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

In the weight paths inspected, saved loads retain their unit and the applicable bar or machine base, plates, collars, side count and stack add-on. Dumbbell pairs are stored as a combined total and displayed per hand. Plate inventory tracks enabled **sizes**, not quantities, so the app cannot establish whether enough physical plates are available; quantity tracking is outside the completed scope reviewed.

This was a targeted, read-only source review, not an exhaustive proof. I checked relevant earlier reports and current source, but did not run the app, fault-injection tests, or a physical iPhone test. The required status helper could not finish because the read-only environment denied its log write. No files were edited.