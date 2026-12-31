STATUS: HANDLED by Claude Dec 31 9:59 PM: the same five as hunt 1231-1225, all repeats already in reports/codex/open-bugs-1201.md (v1.1). Nothing new.

I found five issues in completed features. All were reported earlier and remain **STILL OPEN** in the current source. The first directly affects weight accuracy; three others can lose entered set data under unusual cross-copy conditions.

1. **MAJOR — STILL OPEN: Machine settings can produce the wrong weight.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:70](/Users/rabah/projects/anygym/src/db/gyms.ts:70)  
   Machine settings are keyed by exercise, not by physical station. If a gym has two machines for the same exercise with different starting resistance or numbers of loaded sides, the app can use one machine’s settings for the other and show and save the wrong total. A cable exercise without its own answer can also inherit a shared cable answer.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Ask before applying a legacy shared cable setting.

2. **MAJOR — STILL OPEN: Conflicting submissions can lose a set.**  
   [rowLog.ts:203](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:203), [workoutSets.ts:128](/Users/rabah/projects/anygym/src/db/workoutSets.ts:128)  
   Two open copies can submit different values for the same draft. Both journal entries use the draft ID, so one can overwrite the other; a successful save deletes that shared entry. If the other copy closes before conflict recovery completes, its submitted values can disappear. An earlier report records a database-level reproduction; I did not repeat it.  
   **Fix:** Give each submission its own operation ID and journal entry, separate from the draft ID. Delete only the matching operation after it commits or the user discards it.

3. **MAJOR — STILL OPEN, uncertain: Finish in another copy may omit a checked set.**  
   [useLogRow.ts:58](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:58), [useLogRow.ts:70](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:70)  
   The row is marked submitted before its IndexedDB journal entry is registered. If the durable draft write also fails and another copy finishes in that interval, Finish may miss the submission; the delayed save then encounters an ended workout. I did not reproduce this combination.  
   **Fix:** Coordinate Log admission and Finish across copies. Under that coordination, verify the session is active and durably register the submission before accepting the check. Keep failed submissions visible as unsaved.

4. **MAJOR — STILL OPEN, uncertain: A stale draft can replace newer recovery data.**  
   [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89)  
   One copy can publish an older IndexedDB snapshot to localStorage after another copy has put newer typing there but before its IndexedDB write commits. If iOS kills the newer copy in that interval, the latest weight or reps may be absent from both stores. This timing has not been reproduced in this review.  
   **Fix:** Coordinate snapshot publication across copies and publish only if localStorage still has the version observed by the transaction. Preserve competing dirty rows.

5. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts derive their city from the gym’s current record. Changing it can incorrectly create or suppress a first-visit result on a later finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

In the weight paths inspected, new loads retain their unit and applicable bar or machine base, plates, collars, side count and stack add-on. Dumbbell pairs are saved as a combined total and displayed per hand. The solver tracks enabled plate **sizes**, not quantities, so it cannot establish whether enough physical plates are available; inventory controls are outside the completed scope identified in PLAN.

This was a targeted, read-only source review, not an exhaustive proof or a physical iPhone test. I checked relevant earlier reports and current source; I did not run the app or tests. No files were edited.