STATUS: HANDLED by Claude Dec 24 11:22 PM: items 2 (a tap on another equipment tile re-enables Looks right over an unfinished dumbbell range: a hole in my Dec 23 fix), 4 (the plan viewer omits 'each side') and 6 (a failed plan read looks like no plan) are with a builder now, failing test first. Items 1 and 3 are product calls FOR G; 5 is fixed for the wheel and rack fields (live in 1258820e), a logged set line still rounds (logged minor).
1. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, so two physical machines used for the same exercise can share a starting weight, side count or stack increment even when they differ. An unanswered cable exercise can also inherit a shared answer. The app can show and save a load calculated for the wrong station.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying inherited cable settings. Earlier reports say this product change awaits G’s decision.

2. **MAJOR — STILL OPEN: An unrelated equipment tap bypasses the incomplete dumbbell-range check.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [Steps.tsx:269](/Users/rabah/projects/anygym/src/screens/intake/Steps.tsx:269)  
   Clear a dumbbell range field, then tap another equipment tile: `onChange` clears the unfinished flag even though the incomplete range remains visible. “Looks right” can become available while the old rack is still saved, so the picker can offer weights the user intended to change. This sequence is source-traced, not device-reproduced.  
   **Exact fix:** Derive the hold state from the current range-field validity, or clear `unfinished` only when dumbbells are turned off or the fields actually reset. Keep confirmation disabled while visible range input is incomplete.

3. **MAJOR — STILL OPEN: An unseen Quick exercise demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the precache, and background warming covers the current plan and substitutions. In a gym without signal, an unvisited Quick exercise outside that plan can have no form demo, contrary to SPEC §0’s offline requirement.  
   **Exact fix:** Download eligible Quick demo frames for offline use, expose download readiness and retry, and test an unvisited exercise outside the plan after disconnecting. Earlier reports say the download scope awaits G’s decision.

4. **MAJOR — STILL OPEN: Plan targets can omit “each side.”**  
   [plans.ts:261](/Users/rabah/projects/anygym/src/lib/plans.ts:261), [PlanDayList.tsx:37](/Users/rabah/projects/anygym/src/screens/plans/PlanDayList.tsx:37)  
   The plan viewer formats a target without the item’s `eachSide` flag. A unilateral prescription can therefore read “8 to 12 reps” without saying that the count applies to each side.  
   **Exact fix:** Pass `it.eachSide` through the target formatter and append “each side” for applicable reps and holds. Add a viewer test using a unilateral plan item.

5. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a real **3.125 lb** dumbbell. The rack formatter preserves it, but set wording and last-time cells can show **3.1 lb**.  
   **Exact fix:** Use exact-precision formatting for stored dumbbell weights in set, history and record displays; round only values identified as approximate.

6. **MINOR — STILL OPEN: A failed plan read can look like no plan is selected.**  
   [PlansScreen.tsx:38](/Users/rabah/projects/anygym/src/screens/plans/PlansScreen.tsx:38), [PlansScreen.tsx:62](/Users/rabah/projects/anygym/src/screens/plans/PlansScreen.tsx:62)  
   If the active-plan read fails, the Plan tab can say “Pick one” even when a plan is saved, with no retry for that read.  
   **Exact fix:** Check `state.error` before rendering the empty state, show a plain-language read error, and connect a retry action to `state.retry`.

This was a read-only source review. I did not run the app or tests, reproduce the fault cases, or verify layouts on a physical iPhone. I found no sufficiently substantiated small-phone clipping issue to report.