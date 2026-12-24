STATUS: HANDLED by Claude Dec 25 2:17 AM: 1 and 2 are product calls FOR G; 3 is the known two-contexts SV5 note (answered on bughunt-1224-0650-saving.md); 4 is fixed for the wheel and rack fields; 5 (editing a gym's city changes what past workouts say) is new to my list: logged as a minor in reports/codex/open-bugs-1201.md.
The source review found five previously reported issues that still appear open in completed features. The conflicting-submission issue needs fault-injection testing to establish whether the stated data-loss condition is reachable.

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Settings identify an exercise rather than a physical machine. Two stations used for the same exercise can have different starting resistance, loaded sides, or stack increments. An unanswered cable exercise can also inherit a shared cable answer. The displayed and saved weight can therefore describe the wrong station.

   **Exact fix:** Give each physical machine a stable, gym-specific ID; let the user select it; and associate its settings and saved loads with that ID. Require confirmation before applying an inherited cable setting. Earlier reports note that this product change awaits G’s decision.

2. **MAJOR — STILL OPEN: Quick exercise demos can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)

   Demo photos are excluded from the precache, while background warming covers the current plan and its substitutions. In a gym without signal, an unvisited Quick exercise outside that plan can have no form demo, contrary to SPEC §0’s offline requirement.

   **Exact fix:** Download eligible Quick demo frames for offline use, expose download readiness and retry, and test an unvisited exercise outside the current plan after disconnecting.

3. **MAJOR — STILL OPEN, uncertain: Finish can accept a conflicting journal entry as already saved.**  
   [rowLog.ts:83](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:83), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Two app contexts can submit different values under the same draft ID. Recovery skips a journal entry when that ID is already committed, and Finish checks the ID without comparing its payload. If the differing values survive only in the journal, Finish can omit that submission. I could not establish from source alone that this journal-only state is reachable in normal use.

   **Exact fix:** Compare journaled payloads with the committed receipt using the existing fingerprint and lineage rules. Preserve a mismatch as an unresolved submission, show it before Finish, and require the user to save or explicitly discard it. Add a fault-injection test for conflicting submissions and loss or replacement of the corresponding mirror row.

4. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)

   A legacy rack can contain a real **3.125 lb** dumbbell. The rack formatter preserves it, but set wording and last-time cells use the general formatter and can show **3.1 lb**.

   **Exact fix:** Use exact-precision formatting for stored dumbbell weights in set, history, and record displays; round only values identified as approximate.

5. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)

   Past workouts get their city from the gym’s current record. Editing the city can make earlier workouts appear to have happened in the new city, incorrectly producing or suppressing a first-visit result.

   **Exact fix:** Snapshot the city on the session when the workout starts or finishes, and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

The previously reported incomplete dumbbell-range bypass, missing “each side” in plan targets, and failed-plan-read empty state have fixes in this checkout, so I excluded them. This was a read-only source review; I did not run the app or tests, reproduce the failure cases, or verify small-phone layouts on a device. No files were edited.