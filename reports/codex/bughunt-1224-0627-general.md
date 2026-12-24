The source review found **seven previously reported issues that still appear open** in completed features. The cross-context saving race is source-traced and needs failure-injection testing to confirm its timing.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [drafts.ts:132](/Users/rabah/projects/anygym/src/lib/drafts.ts:132), [workoutFinish.ts:79](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:79)

   A Log tap marks the row before its durable journal write. If the draft mirror write fails and another context finishes before the journal entry is registered, Finish may not see the submitted set. The later Log then encounters an ended workout. This requires a failed write and a narrow timing window; I did not reproduce it.

   **Exact fix:** Coordinate Log admission and Finish across app contexts. Under that coordination, check that the workout is active and durably register the submitted payload before acknowledging it. If registration fails, retain the values and show that the set was not saved. Provide cross-context coordination when Web Locks is unavailable.

2. **MAJOR — STILL OPEN: Machine settings can describe the wrong physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Settings identify an exercise, not a physical machine. Two stations used for the same exercise can have different starting resistance, loaded sides or stack increments; an unanswered cable exercise can also inherit a shared cable answer. The displayed or saved load can therefore be wrong.

   **Exact fix:** Give physical machines stable gym-specific IDs, let the user select the station, and associate its settings and saved loads with that ID. Require confirmation before using inherited settings. Earlier reports note that this product change is awaiting a decision.

3. **MAJOR — STILL OPEN: An unseen Quick exercise demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)

   Exercise photos are excluded from the precache, while background warming covers the current plan and its substitutions. After losing signal, a user can select a Quick exercise outside that plan and find its demo unavailable, contrary to SPEC §0’s offline requirement.

   **Exact fix:** Download eligible demo frames for offline use, including Quick exercises, and show download readiness and retry feedback. Test an unvisited exercise outside the plan after disconnecting.

4. **MAJOR — STILL OPEN: Plan targets omit “each side.”**  
   [plans.ts:277](/Users/rabah/projects/anygym/src/lib/plans.ts:277), [PlanDayList.tsx:37](/Users/rabah/projects/anygym/src/screens/plans/PlanDayList.tsx:37)

   The plan viewer formats the target without the item’s `eachSide` flag. A unilateral exercise prescribed for 8–12 reps each side can appear as 8–12 reps, which the user may interpret as the total.

   **Exact fix:** Pass `it.eachSide` into target formatting and show “each side” for applicable reps and holds. Test a unilateral exercise from a shipped plan.

5. **MINOR — STILL OPEN: An older dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)

   A rack saved before the two-decimal input restriction can contain a 3.125 lb dumbbell. The rack formatter preserves it, but set wording and last-time cells use a general formatter that can show **3.1 lb**.

   **Exact fix:** Use exact-precision formatting for stored dumbbell weights in set, history and record displays. Round only values identified as approximate.

6. **MINOR — STILL OPEN: A failed plan read looks like no plan is selected.**  
   [PlansScreen.tsx:26](/Users/rabah/projects/anygym/src/screens/plans/PlansScreen.tsx:26), [PlansScreen.tsx:46](/Users/rabah/projects/anygym/src/screens/plans/PlansScreen.tsx:46)

   If the initial active-plan read fails, the Plan tab can say “Pick one” even when the user has a saved plan. It provides no retry for that read.

   **Exact fix:** Check `state.error` before rendering the empty state, show a plain-language read error, and connect a retry action to `state.retry`.

7. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)

   Past sessions get their city from the gym’s current record. Changing that city makes earlier workouts appear to have happened in the new city for first-visit calculations, which can produce or suppress an award incorrectly.

   **Exact fix:** Snapshot the city on the session when the workout starts or finishes and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

Several earlier findings are now fixed in this checkout, including stack-step confirmation, gym-check range validation, the Quick coverage label, and the update reload’s write check; I excluded them. This was a read-only source review: I did not edit files, run the app or tests, or verify layouts on an iPhone. I found no sufficiently substantiated small-iPhone clipping issue to report.