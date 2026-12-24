I found four previously reported product issues that still appear open in the current source, plus four test blind spots. The product findings below are **source-traced, not reproduced on a device**.

1. **MAJOR — STILL OPEN: An incomplete dumbbell range can be confirmed.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38) and [Steps.tsx:269](/Users/rabah/projects/anygym/src/screens/intake/Steps.tsx:269)  
   Clear a dumbbell range field, then toggle an unrelated equipment tile. The second action clears `unfinished`, although the incomplete range remains visible and the old rack remains saved. “Looks right” becomes available, and the workout picker can offer weights from that old rack.  
   **Fix:** Derive the confirmation hold from the current range-field validity, or clear `unfinished` only when dumbbells are disabled or the range fields are reset. Add a Playwright test for that exact sequence and assert confirmation stays disabled.

2. **MAJOR — STILL OPEN: Plan targets can omit “each side.”**  
   [plans.ts:277](/Users/rabah/projects/anygym/src/lib/plans.ts:277), called by [PlanDayList.tsx:37](/Users/rabah/projects/anygym/src/screens/plans/PlanDayList.tsx:37)  
   The plan viewer formats targets without passing the item’s `eachSide` flag. A unilateral target can consequently read as 8–12 reps without saying those reps are for each side. Shipped plans contain `eachSide` items.  
   **Fix:** Pass `it.eachSide` into target formatting and append “each side” for applicable rep and timed targets. Test a unilateral item from a shipped plan in the plan viewer.

3. **MAJOR — STILL OPEN: An unseen Quick exercise can lack its demo offline.**  
   [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187) and [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, and background warming covers the current plan and substitutions. A user who loses signal before opening a Quick exercise outside that set can find its demo unavailable. Earlier reports record the download policy as awaiting G’s decision.  
   **Fix:** Provide an offline download for eligible demos, including Quick exercises, with readiness and retry feedback. Test an unvisited exercise outside the current plan after disconnecting.

4. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96), and [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack may contain a real **3.125 lb** dumbbell. The rack formatter preserves it, but set wording and last-time cells can display **3.1 lb** instead.  
   **Fix:** Use exact rack-weight formatting for stored dumbbell weights in set, history and record displays; retain approximate rounding only for values identified as converted or approximate.

Test blind spots, ordered by impact:

5. **MAJOR — STILL OPEN: An offline test preloads the screens it is meant to exercise.**  
   [ship-7.3.spec.ts:40](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:40) calls [idleScreensLoaded](/Users/rabah/projects/anygym/tests/helpers/offline.ts:24), which imports screen chunks online.  
   **Counterexample:** A required chunk is absent from the service-worker cache, but the helper fetches it before disconnecting, allowing the subsequent flow to pass. This is a coverage risk; I have not established that a chunk is missing.  
   **Test to add:** On a fresh install, wait for service-worker control, disconnect without importing screens through the helper, reload, open previously unvisited tabs and the logger, and save and verify a set.

6. **MAJOR — STILL OPEN: A run-finish assertion partly repeats the implementation.**  
   [live-4.3.test.ts:210](/Users/rabah/projects/anygym/src/lib/run/__tests__/live-4.3.test.ts:210) compares `finishRun` with `liveRow`.  
   **Counterexample:** Both functions omit the same route break; their equality still passes. Other assertions in the file cover gaps, but this comparison alone does not prove a finished run persists one.  
   **Test to add:** Feed a track with a known unbridged gap, finish and restore it through the database, then assert literal break endpoints, distance and dashed route segments without constructing expected values with `liveRow`.

7. **MAJOR — STILL OPEN: The fresh-user golden walkthrough stops after one set.**  
   [01-intake-first-workout.spec.ts:8](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:8) ends after checking the first saved set. SPEC 13.3 asks for onboarding through three sets and Finish, measured in taps.  
   **Counterexample:** The first set saves but Finish loses a later set; this walkthrough remains green.  
   **Test to add:** Start with an empty database, complete onboarding, start Today’s workout, log three sets and finish. Verify all three in History; measure onboarding time and taps to log a set when the suggested weight is correct.

8. **MINOR — STILL OPEN: Monkey “swipes” use a mouse, and Run is absent.**  
   [monkey.ts:175](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:175) uses mouse events; [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28) lists no Run screen.  
   **Counterexample:** Finger scrolling breaks because of `touch-action`, or a Run overlay traps touches, while these monkey cases pass.  
   **Test to add:** Send touch gestures on supported browsers and first prove a known scroll area moves. Add seeded 90-second Run setup and live-run cases with controlled GPS, then check that controls and navigation respond and the error collector is empty.

The earlier run-end and first-save-warning findings are **fixed in this checkout**, and the latter now has a targeted Vitest assertion, so I excluded them. I did not run Vitest or Playwright because their configured workflows write artifacts in this read-only environment. This was a targeted review of the source, tests and prior reports, not an exhaustive audit of every file or archived report. No files were edited.