## Product findings

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.** [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:118](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:118)  
   A Log is marked locally before its submission is durably registered. If another context finishes in that interval, Finish can see no unresolved submission and save without the set; the later Log encounters an ended workout. This race is supported by the source but was not reproduced on a phone.  
   **Fix:** Register each submission under the session lock while checking that the workout is active. Under that lock, Finish must reconcile submissions against commit and cancellation receipts and refuse unresolved ones. Include this state in Finish Undo.

2. **MAJOR — STILL OPEN: Clearing a dumbbell range leaves the old range in use.** [useEquipmentEdit.ts:32](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:32)  
   The range editor emits `undefined` when a range is cleared or invalid, but the handler ignores it. The saved rack remains available, so a lifter can be offered a dumbbell weight that is no longer available.  
   **Fix:** Save `null` when the range is cleared or invalid, and make the picker unavailable until a valid range is saved.

3. **MAJOR — STILL OPEN: Different cable stations share one setting.** [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58)  
   Every exercise whose name contains “cable” uses the same machine ID. At a gym with stations that have different stack increments, a setting entered for one station can cause the other to offer an unavailable pin weight.  
   **Fix:** Give physical stations stable gym-specific IDs, let the lifter select the station, and associate its settings and saved loads with that ID.

4. **MAJOR — STILL OPEN: A recovered failed Log looks like an ordinary unchecked row.** [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:239](/Users/rabah/projects/anygym/src/lib/setTable.ts:239)  
   If the app is killed after a submission is journaled but before it commits, its values return, but the row does not say the prior submission needs retrying. The lifter can mistake it for a recorded set. Finish does check for unresolved submissions.  
   **Fix:** Carry recovered submission status into the row and show “Not saved yet · Try again,” clearing it only after the preserved submission commits.

5. **MAJOR — STILL OPEN: A fastest-distance record can cross an untimed auto-pause leg.** [tracker.ts:273](/Users/rabah/projects/anygym/src/lib/gps/tracker.ts:273), [efforts.ts:29](/Users/rabah/projects/anygym/src/lib/run/efforts.ts:29)  
   When movement resumes after auto-pause, the tracker can add distance whose time is unknown without recording a break. The record calculation then treats that leg as normally timed and can include it in a fastest-distance record.  
   **Fix:** Persist an explicit boundary for untimed legs and exclude efforts crossing it. An existing expected-failure test also exposes related stopped-time behavior; see the test audit.

6. **MINOR — STILL OPEN: Finish can name the wrong best set.** [ExerciseList.tsx:38](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:38), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The set count includes drop sets, while the best-set selector excludes them whenever a normal work set exists. A 50 lb × 8 work set and 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Fix:** Select the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

7. **MINOR — STILL OPEN: VoiceOver cannot read the visible previous result on a logged row.** [SetRows.tsx:113](/Users/rabah/projects/anygym/src/screens/workout/SetRows.tsx:113)  
   The button’s accessible label replaces its descendant text and omits `last`. A VoiceOver user can hear today’s set but not the visible “Last time” result.  
   **Fix:** Include the previous result in the button’s accessible name, identified as “Last time,” when it exists.

8. **MINOR — STILL OPEN: Quick builder’s exercise count is not separately exposed to screen readers.** [TimeMeter.tsx:14](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:14)  
   The visible exercise count is inside a `meter`, whose descendants are presentational to accessibility tools. Its accessible value describes minutes, leaving the exercise count unavailable as a separate readable item.  
   **Fix:** Move the count outside the meter and give the meter its own accessible name.

## Test blind spots

9. **MAJOR — Mocking bypasses the real active-gym subscription.** [codex-cover-useActiveGym.test.ts:15](/Users/rabah/projects/anygym/src/db/__tests__/codex-cover-useActiveGym.test.ts:15)  
   The test replaces Dexie `liveQuery`, never executes its query, and manually delivers gym objects. **Counterexample:** a successful database switch fails to update the real subscription; this test still passes.  
   **Add:** Mount a consumer using real React and Dexie against a test database, switch gyms through the real database helper, and assert that the displayed gym *and equipment* update without a remount.

10. **MAJOR — Known record failures are expected to fail rather than protect the release.** [codex-tfa-auto-pause-efforts.test.ts:25](/Users/rabah/projects/anygym/src/lib/run/__tests__/codex-tfa-auto-pause-efforts.test.ts:25)  
    The auto-pause record and ghost tests use `it.fails`, so the known failures do not fail the suite. **Counterexample:** a run with a long stopped interval gets an incorrect 5 km result and the suite remains green.  
    **Add:** After fixing the behavior, convert these to ordinary passing tests. Also add an assertion that a fastest effort cannot cross the newly recorded untimed boundary, even when its apparent speed is plausible.

11. **MINOR — A best-set test repeats the selector’s narrow rule without checking the displayed claim.** [records.test.ts:56](/Users/rabah/projects/anygym/src/lib/__tests__/records.test.ts:56)  
    The test checks work-set selection but has no mixed work/drop-set example against the finish-screen wording. **Counterexample:** the selector returns 50 lb while the screen counts a 60 lb drop set and calls 50 lb the “best.”  
    **Add:** Render the finish exercise list with those two sets and assert that its count and “best” value describe the same eligible set population.

12. **MINOR — SPEC 13’s monkey and device coverage is incomplete by default.** [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25), [playwright.config.ts:54](/Users/rabah/projects/anygym/playwright.config.ts:54)  
    The monkey screen list omits Run. Its tests also lack `@matrix`, so the default configuration excludes Android and the 320 floor; other untagged UI tests are similarly excluded unless `PW_FULL_MATRIX=1`. **Counterexample:** a Run sheet becomes stuck on a small Android screen while the default suite passes.  
    **Add:** Seeded 90-second Run-start and live-run monkey cases with controlled geolocation, checking that sheets close and controls remain usable. Run them and the other UI specs across all seven projects in the required full-matrix check. Native touch panning also needs device-level coverage: the current monkey helper uses mouse drags.

This was a read-only source and test review. I did not run Vitest or Playwright because their normal workflows write artifacts; the status script also could not write its temporary log. The timing and accessibility findings have not been reproduced on a physical iPhone. The earlier revision-only reconciliation, backup snapshot, and wrong-unit dumbbell-cache reports have corresponding changes in the current source and are not repeated here.