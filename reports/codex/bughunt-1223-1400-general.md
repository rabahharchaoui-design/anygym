STATUS: HANDLED by Claude Dec 23: all eight are known and tracked in reports/codex/open-bugs-1201.md (none new). Item 7's new input rule is merged on s4-run; item 6 is in Codex's carryover2 build waiting for Grok's review; items 1 to 3 are next in Claude's lane; items 4 and 5 are product calls FOR G.
I found **eight issues in completed features**, all reported previously and still visible in this checkout. The two timing races are source-traced, not reproduced. I did not run the app or tests or verify behavior on a physical iPhone.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   The row is marked and shown as checked before its IndexedDB journal registration. If another context finishes the workout in that interval, Finish can miss the submission and save without it. This race is **not reproduced**.  
   **Fix:** Register the submission under the same cross-context session lock as Finish, checking that the workout is active while holding it. Keep the row pending until registration succeeds; if Finish wins, retain the values and say the set was not accepted. Provide equivalent coordination where Web Locks are unavailable.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after journaling a set but before committing it, recovery retains its values but presents an ordinary unchecked row. The user may think the earlier tap saved the set; it remains absent unless retried.  
   **Fix:** Carry the recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: An update takeover can interrupt an active workout.**  
   [pwa.ts](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   A workout can start after update application begins but before takeover checks activity. The new service worker can remove old cached files while the page defers reloading, so a later lazy-loaded workout screen can fail. This race is **not reproduced**.  
   **Fix:** Coordinate workout and run starts with update application across the takeover boundary, and retain the old version’s required assets until the active session can safely reload. Test a start between application and takeover.

4. **MAJOR — STILL OPEN: Machine settings can describe the wrong physical station.**  
   [exerciseLoad.ts](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Settings identify an exercise rather than a physical machine, and an unanswered cable exercise can inherit a shared cable answer. Two stations used for the same exercise can therefore share the wrong starting resistance, side count or stack increment, resulting in an incorrect logged load.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying an inherited setting.

5. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the precache, and background warming covers the current plan and permanent substitutions. An unseen Quick exercise outside that plan can lack its demo after signal is lost, contrary to SPEC §0’s offline requirement.  
   **Fix:** Download eligible demo frames for offline use after first load and show whether that download is ready. Verify an unseen Quick exercise outside the plan after disconnecting.

6. **MINOR — STILL OPEN: Reducing the Quick builder’s time keeps an over-budget workout.**  
   [BuilderScreen.tsx](/Users/rabah/projects/anygym/src/screens/quick/builder/BuilderScreen.tsx:33), [quickBuilder.ts](/Users/rabah/projects/anygym/src/lib/quickBuilder.ts:132)  
   After adding exercises, the user can go Back and choose fewer minutes. The existing picks remain, and Start accepts them even if their estimate exceeds the new budget.  
   **Fix:** When the budget is reduced below the kept workout’s estimate, show the overage and require the user to remove exercises or choose a longer duration before Start.

7. **MINOR — STILL OPEN: An accepted dumbbell weight can display as a different weight.**  
   [format.ts](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   The range validator accepts a rack from 2.5 to 3.75 lb in 0.625 lb steps, which includes a 3.125 lb dumbbell. The app retains 3.125 lb per hand but displays **3.1 lb** as though exact.  
   **Fix:** Display accepted rack weights exactly, or restrict accepted precision to what the app can display. Label rounded conversions as approximate.

8. **MINOR — STILL OPEN: VoiceOver cannot read the Quick builder’s muscle coverage.**  
   [TimeMeter.tsx](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28), [MuscleMap.tsx](/Users/rabah/projects/anygym/src/components/muscles/MuscleMap.tsx:330)  
   The coverage map is hidden from assistive technology and has no equivalent muscle list, so a VoiceOver user cannot review the coverage of exercises added so far.  
   **Fix:** Provide an accessible text equivalent from the same confirmed coverage data, update it after Add and Undo, and say when coverage is unknown.

Several findings in the latest general report have since been addressed in this checkout, including unfinished-run restore, stack-step confirmation, the gym-check confirmation guard, finish best-set selection, and symmetric cross-unit comparison. I have not repeated them. No files were edited.