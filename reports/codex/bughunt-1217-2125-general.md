I found **10 issues in completed features**, all reported previously and still present in the current source. The saving and update races are inferred from the code; I did not reproduce them on a physical iPhone.

1. **MAJOR — STILL OPEN: Machine settings can be applied to the wrong machine.** [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine, and a cable exercise can inherit a shared cable setting. Two machines used for the same exercise can therefore share the wrong starting resistance, side count or stack increment, producing an incorrect saved weight.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate settings and saved loads with that ID. Treat inherited settings as unconfirmed until verified.

2. **MAJOR — STILL OPEN: Stack weights are offered before the increment is confirmed.** [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   The picker uses the gym default while the first-use question is closed. For example, a 5 lb default can offer and save a 35 lb pin on a machine whose stack advances by 10 lb.  
   **Fix:** Require confirmation or entry of the machine’s increment before offering loggable pins; present the gym default as a suggestion.

3. **MAJOR — STILL OPEN: Editing a dumbbell range can leave the old rack in use.** [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   During a gym check, an incomplete or invalid range is ignored. The old range remains saved and “Looks right” can remain enabled, so the picker can offer weights the current rack does not have.  
   **Fix:** Clear the stored and remembered range when input becomes incomplete or invalid, and prevent confirmation until a valid range is saved or dumbbells are removed.

4. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.** [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the draft before its durable submission is registered. If another context finishes the workout in that interval, the workout can finish without that set; the delayed submission then encounters a finished workout.  
   **Fix:** Admit each submission under the same cross-context session lock as Finish. While holding it, check that the workout is active and durably register the payload. If Finish wins, retain the values and report that the Log was not accepted.

5. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.** [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS closes the app after a submission reaches the journal but before the set commits, recovery retains the values but shows an ordinary unchecked row. The set is absent from history unless retried, although the user already tapped Log.  
   **Fix:** Carry recovered submission status into the displayed row, show “Not saved yet · Try again,” and retry the preserved payload. Clear the warning only after commit or explicit cancellation.

6. **MAJOR — STILL OPEN: An update takeover can block workout completion.** [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:106](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:106)  
   If a workout starts between applying an update and the takeover activity check, the new service worker can remove old cached files while the page defers reload. A later lazy-loaded screen, including Finish, can fail. Committed sets remain in IndexedDB.  
   **Fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already occurred, provide a safe reload into the new version with durable activity state restored.

7. **MAJOR — STILL OPEN: Plan targets omit “each side.”** [plans.ts:277](/Users/rabah/projects/anygym/src/lib/plans.ts:277)  
   The plan viewer drops the item’s `eachSide` flag. A unilateral exercise prescribed for 8–12 reps per side appears as 8–12 reps, which a user can interpret as the total.  
   **Fix:** Include `it.eachSide` in the target wording for applicable reps and holds, and test a unilateral exercise in a shipped plan.

8. **MINOR — STILL OPEN: A failed plan read can look like no plan is selected.** [PlansScreen.tsx:26](/Users/rabah/projects/anygym/src/screens/plans/PlansScreen.tsx:26), [PlansScreen.tsx:46](/Users/rabah/projects/anygym/src/screens/plans/PlansScreen.tsx:46)  
   If the active-plan read fails, the Plan tab can say “Pick one” despite a saved plan, without a retry for that read.  
   **Fix:** Check the active-plan read error before rendering the empty state; show a plain-language error and connect retry to that read.

9. **MINOR — STILL OPEN: Editing a gym’s city changes past workout facts.** [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Historical workouts get their city from the gym’s current record. Changing a gym from Tokyo to Osaka makes earlier Tokyo workouts count as Osaka workouts and can affect first-visit recognition.  
   **Fix:** Snapshot the city on each session when the workout starts or finishes, use that snapshot for historical facts, and treat older sessions without one as unknown.

10. **MINOR — STILL OPEN: A valid custom dumbbell weight can display as a different weight.** [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
    A valid custom rack can include a 3.125 lb dumbbell; the app saves that value but displays **3.1 lb**.  
    **Fix:** Display exact user-entered and generated rack weights without rounding them to one decimal. Reserve rounded formatting for values explicitly identified as approximate.

This was a read-only source review. I did not edit files or run the test suite; the project’s normal test and status workflows write output. The findings therefore do not establish physical-device behavior or complete coverage of every built flow.