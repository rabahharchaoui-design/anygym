STATUS: HANDLED by Claude Dec 30: nothing new; all eleven are on the open list (reports/codex/open-bugs-1201.md).

I found **six still-open product issues and five test blind spots** in completed features. The cross-context saving races are supported by the code paths but were **not reproduced**; they depend on particular timing or storage failures.

This was a targeted read-only review of the project rules, relevant prior reports, completed PLAN items, source, and tests—not an exhaustive reading of the entire report archive or test suite. I did not run the app or suites: their normal workflows write build, log, or test-result files. No files were edited.

### Product findings

1. **MAJOR — STILL OPEN: Machine answers can produce the wrong logged weight.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Answers are keyed by exercise, not physical machine; an unanswered cable exercise can also inherit a shared cable answer. If two stations for the same exercise have different starting resistance, increments, or plate arrangements, the displayed and saved load can be wrong.  
   **Exact fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate settings and logged loads with that ID. Require confirmation before applying a legacy shared cable answer to a station.

2. **MAJOR — STILL OPEN, uncertain: Finish in another app context can omit a tapped set.** [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:117](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:117)  
   Log marks the draft but waits until after a paint to register its journal entry. If durable draft storage fails and another context finishes in that interval, Finish can see neither the draft nor the journal; the delayed Log then encounters an ended workout.  
   **Exact fix:** Coordinate Log admission and Finish across contexts, including where Web Locks is unavailable. Under that coordination, check that the workout is active and durably register the payload before accepting Log. Preserve and identify unsaved values if registration fails.

3. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can erase a recovery record.** [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:127](/Users/rabah/projects/anygym/src/db/workoutSets.ts:127)  
   Two contexts can submit different values for the same draft under the same journal ID. One journal entry can overwrite the other, and a successful Log deletes that ID. If the other values also failed to persist as a draft and that context is killed before recovery, they may be lost.  
   **Exact fix:** Give each submission its own operation ID and journal record, keeping the row ID separately. Delete only the matching operation after its payload commits or the user explicitly discards it.

4. **MAJOR — STILL OPEN, uncertain: An older draft snapshot can overwrite newer typing.** [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89)  
   While one context’s IndexedDB transaction is in progress, another can write newer input to shared localStorage and queue its own database write. The first can publish its older merged snapshot over that input. If the second context is killed before its queued transaction commits, the newer values may be in neither store.  
   **Exact fix:** Coordinate draft publication across contexts. Before replacing localStorage, compare its current value with the value observed before the transaction and merge or preserve intervening changes.

5. **MAJOR — STILL OPEN: Undoing a unit switch can erase newer equipment answers.** [equipment.ts:119](/Users/rabah/projects/anygym/src/db/equipment.ts:119)  
   Undo restores the entire earlier gym record. If equipment answers or plate colors change after the switch but before Undo, those newer changes are overwritten. A cross-context equipment change is one way to trigger this; that scenario was not reproduced here.  
   **Exact fix:** Reverse the switch transactionally while preserving subsequent changes and the answers for both units. Detect a superseded switch and refuse stale Undo with an explanation.

6. **MAJOR — STILL OPEN: Some unvisited Quick deck demos can be missing offline.** [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6)  
   Extra deck moves load their photos only while a deck is open. A user who loses signal before viewing a card can lack its form demo. The extent of advance downloading is recorded as an open owner decision.  
   **Exact fix:** Once that scope is decided, include eligible extra deck frames in the offline download, show download readiness, retry incomplete downloads, and test an unvisited card after disconnecting.

### Test blind spots

7. **MAJOR — STILL OPEN: Real map loading is mocked away.** [fixtures.ts:54](/Users/rabah/projects/anygym/tests/fixtures.ts:54), [tiles.ts:16](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:16)  
   **Counterexample:** The tile service changes its CORS headers or response format, leaving the real map blank while the suite passes using synthetic tiles or the offline fallback.  
   **Exact test to add:** Add a separately invoked, network-enabled WebKit integration test that opens the Run map against the configured service, verifies actual map content renders, and reports failed tile requests.

8. **MAJOR — STILL OPEN: Default Playwright runs omit ordinary UI tests on four matrix devices.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged workout flow passes on the iPhones while its primary action is covered on small Android; those projects select only `@matrix` tests by default. This is a coverage gap, not evidence of current clipping. The prior report records the owner’s decision to run the full matrix at the final gate.  
   **Exact test to add:** At that gate, enumerate and run every UI spec on all seven SPEC 13.4 projects with `PW_FULL_MATRIX=1`; fail a configuration check if a required project excludes a spec without an explicit reason. Check that primary actions are visible, unobscured, and tappable.

9. **MINOR — STILL OPEN: A duration assertion uses production arithmetic as its oracle.** [quick-journeys-q7.spec.ts:147](/Users/rabah/projects/anygym/tests/quick-journeys-q7.spec.ts:147), [quick.ts:297](/Users/rabah/projects/anygym/tests/helpers/quick.ts:297)  
   **Counterexample:** If the shared estimator doubles rest periods, the displayed minutes and `quickListMinutes(items)` can change together, so the assertion still passes.  
   **Exact test to add:** Use fixed single-exercise and paired-block fixtures with set and rest times calculated independently from the spec. Assert literal expected minutes on the review screen before and after removing an exercise, without calling the production estimator for expected values.

10. **MINOR — STILL OPEN: The GPS retry unit test suppresses React effects.** [useGeo-retry.test.ts:8](/Users/rabah/projects/anygym/src/hooks/__tests__/useGeo-retry.test.ts:8)  
    **Counterexample:** The GPS watch could leak when the Run start screen unmounts while these tests pass because `useEffect` is a no-op.  
    **Exact test to add:** Mount the real hook with mocked geolocation, start a watch, dispatch hidden and visible `visibilitychange` events, and assert that the old watch is cleared and a new one starts. Unmount and assert that the active watch is cleared.

11. **MINOR — STILL OPEN: The complete new-user journey does not measure SPEC 13’s timing and tap targets.** [11-first-session-whole.spec.ts:99](/Users/rabah/projects/anygym/tests/golden/11-first-session-whole.spec.ts:99)  
    The test covers onboarding, a whole workout, Finish, and History, but does not assert onboarding under 60 seconds or count taps to accept a suggested set. **Counterexample:** An extra mandatory onboarding step or Log confirmation can pass the journey while exceeding those targets.  
    **Exact test to add:** Instrument a fresh-install walkthrough through onboarding, Today, three suggested sets, and Finish. Measure onboarding in a documented test environment and separately count the user taps needed for each suggested set against the SPEC targets.

The earlier finding that the offline test preloads every target is **not repeated**: [offline-unvisited-75.spec.ts](/Users/rabah/projects/anygym/tests/offline-unvisited-75.spec.ts:21) now covers previously unvisited screens after disconnecting.