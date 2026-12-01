# Batch review 1130b (Claude, Dec 1; s4-run at e743034f)
Code reading only. 65 Codex builds NEW (64 tests only, 1 app code) plus 8 Grok audits. Helper notes: /tmp/codex-batch-review-1130b-unitcheck.md, -speccheck.md, Part B: -partB.md. skip-reasons rule (it.fails needs a comment line above) checked by script on every added file: only #2 unit, #37, #25, #39 fail it. Expected-fail tests cite the audit finding, none names a fixing PLAN item (rule asks for that): Claude adds the PLAN home when merging.

## #1 SV2fix2-1130-0533 (3be7fafc) [TOUCHES APP CODE] NEEDS FULL REVIEW
APP CODE (src/lib/drafts.ts, setTable.ts, rowLog.ts, db/workoutSets.ts, 7 new helper files, 6 existing tests edited, tests/sv2-drafts.spec.ts). Serves PLAN SV2 (fix list A to F in reports/codex/review-SV2-1128-0318.md). verify file for this exact head: PASS (no new failures), phone suite 27 failures all pre-existing or flaky. Grok in handoff: told "do not merge yet" for SV2fix (earlier head), no word yet on this head. Judgement: READY for full review, not plainly wrong. A (lineage ancestors) and C (durable draft-removed markers, localStorage-only row survives) are done with tests; E done (legacy receipt does not acknowledge); F done (setTypes.ts split, rowReceipts helper). B is still open by choice: setTable.test.ts now says "a committed set without payload evidence keeps the draft" (the review wanted that proven safe or restricted). Watch: it deletes 'older and equal revisions are used up' and 'uses the stored submitted mark' tests and replaces them with fingerprint versions (check they are equal in strength); adds a new kv key kind 'draft-removed:*' (check backup SV4 and Finish clear it); types.ts is 400 lines. Merge-tree clean. Side effect: once it merges, the 11 removed-draft duplicates in this batch would pass unexpectedly (they are REJECT).

## #2 tfa-audit-audit-screen-intake-20261129-1130-1009 (af8879cc) [TESTS ONLY] FIX FIRST
keep tests/codex-tfa-intake.spec.ts test 1 ("Skip the rest preserves the selected knee restriction"); drop test 2 (waitForTimeout(500); same bug as #28's redo spec); delete src/lib/__tests__/codex-tfa-intake-skip.test.ts (same path as #13's, and its two it.fails at lines 10 and 17 have no one-line reason comment, so skip-reasons.test.ts fails).

## #3 tfa-audit-audit-commits-20261129-9-1130-0946 (647b3aa8) [TESTS ONLY] REJECT
both tests assert muscle pair and numbered form tips below the sets on the workout screen; M17 moved them to the Exercise info sheet (info-muscles, info-cues) on purpose and m17.spec.ts asserts the old cards are gone. The expected fail passes for the wrong reason.

## #4 tfa-audit-audit-screen-review-20261129-1130-1035 (43e30563) [TESTS ONLY] APPROVE
review race (decision comes back after earlier save) and last card cannot be marked wrong muscles: both real (useCandidateReview.ts decide(), ReviewScreen.tsx all-done branch). test.fail with reasons, no sleeps.

## #5 tfa-audit-audit-screen-history-20261129-1130-1002 (ffb7d517) [TESTS ONLY] APPROVE
History: imported uncertain warm-up shows no Not sure (HistoryDetail.tsx:63) and imported workouts list in reverse order (db/history.ts:224). Both real, locators exist.

## #6 tfa-audit-audit-screen-workout-20261129-1130-1110 (bba50236) [TESTS ONLY] APPROVE
useAfterSet: a late save of an earlier exercise replaces the later exercise's rest timer and chip. Real, deterministic, reason comments present.

## #7 tfa-audit-audit-screen-today-20261129-1130-1104 (43872b04) [TESTS ONLY] APPROVE
failed time trim: choice is cleared before the write (startBudget.ts applyNextStart) and the user is not told. Unit test verified real; the spec patches IDB put and was not independently verified (small residual risk).

## #8 tfa-audit-audit-theme-empty-and-error-states-2026112-1130-1119 (62ac67f8) [TESTS ONLY] FIX FIRST
keep test 1 (run setup read failure has no Retry, useRunSetup.ts:20-23); drop test 2 (preview read failure), which is the same as #11's test.

## #9 tfa-audit-audit-theme-data-honesty-20261130-1130-1117 (ef863463) [TESTS ONLY] REJECT
duplicate of #12 (same auto-pause cause, weaker: second test passes when no result is returned).

## #10 tfa-audit-audit-theme-gps-and-runs-20261130-1130-1132 (04f7ffb1) [TESTS ONLY] REJECT
asserts the whole confirmed GPS gap is not moving time, but PLAN 4.4a deliberately keeps the first 15 s of a gap (tracker.ts:15-17, summary.ts DASHED_NOTE); needs G's decision before a test pins the opposite.

## #11 tfa-audit-audit-theme-empty-and-error-states-2026113-1130-1126 (6eafdb02) [TESTS ONLY] APPROVE
plan preview read failure leaves a blank screen with no Back or Retry (QuickScreen.tsx:261). Real. Keep this one, not #8's copy.

## #12 tfa-audit-audit-theme-numbers-units-and-rounding-202-1130-1153 (168d049b) [TESTS ONLY] APPROVE
stopped time counts in fastest 5 km and ghost comparison (efforts.ts uses timestamps; Run.timedM unused). Real; keep this, not #9.

## #13 tfa-audit-audit-theme-intake-and-onboarding-20261130-1130-1146 (fb9bc54b) [TESTS ONLY] FIX FIRST
keep src/db/__tests__/codex-tfa-intake-rebuild.test.ts and src/lib/__tests__/codex-tfa-intake-skip.test.ts; drop tests/codex-tfa-intake-skip.spec.ts (48 line brittle walk through every intake step; #2 covers the same bug from a seeded draft).

## #14 tfa-audit-audit-theme-plans-and-schedule-20261129-1130-1217 (43d59b33) [TESTS ONLY] APPROVE
fixed plan: finishing Day 5 first wraps the week (carry.ts fresh() has no pendingDayIndices, plans.ts:372-377). Real, deterministic.

## #15 tfa-audit-audit-commits-20261129-2-1130-0938 (714ef806) [TESTS ONLY] REJECT
M17 unpins the exercise name at 320 on purpose (usePinFits.ts:15-19; m17.spec.ts asserts no data-pin at 320 big text); same flow as #40. Ask G before pinning it again.

## #16 tfa-audit-audit-theme-security-and-privacy-20261130-1130-1233 (8eeea415) [TESTS ONLY] REJECT
asks for no street-level tile requests, which contradicts SPEC 12.10 (OpenFreeMap tiles); also two waitForTimeout(2000). Needs G's decision, not a test.

## #17 tfa-audit-audit-screen-dev-20261129-1130-0957 (2d0f9394) [TESTS ONLY] APPROVE
dev load preview writes to the real active gym (EquipmentWeightSheet.tsx:62 via LoadsDevScreen.tsx). Real, five parameterised expected fails with a comment.

## #18 tfa-audit-audit-theme-text-130-and-voiceover-2026113-1130-1257 (bf354543) [TESTS ONLY] REJECT
duplicate of #50 (over-specific button name regexes).

## #19 tfa-bughunt-1128-1429-saving-1130-1542 (4d364572) [TESTS ONLY] REJECT
removed-draft test: bug real (drafts.ts:210) but SV2fix2 adds durable removal markers for it; would pass unexpectedly once SV2fix2 merges. Nine near copies in this batch.

## #20 tfa-audit-audit-screen-quick-20261129-1130-1026 (a61467d8) [TESTS ONLY] FIX FIRST
keep only 'a hidden exercise is absent when the same idea is reopened'; drop 'all eight targets' and 'Pick exercises myself' (they test features PLAN Q3a1 and Q8 have not built yet) and 'Undo hide' (unverified).

## #21 tfa-bughunt-1129-0719-saving-1130-1605 (b2b909e5) [TESTS ONLY] REJECT
same removed-draft duplicate as #19.

## #22 tfa-audit-audit-screen-settings-20261129-1130-1051 (d96e1270) [TESTS ONLY] FIX FIRST
keep unit test 'undoes a unit change without undoing a later plate color choice' (equipment.ts:122) and spec 'clearing the heaviest dumbbell removes the old rack' (GymEquipment.tsx:56); drop unit test 'does not invent a metric rack' (contradicts documented behavior equipment.ts:80-88) and spec 'Settings edits a saved Smith bar answer' (feature not built, PLAN item 7.2).

## #23 tfa-audit-audit-theme-reduce-motion-20261130-1130-1219 (ef96de75) [TESTS ONLY] FIX FIRST
bug real (TabBar.tsx:23,48-51 reads reduced motion once). Replace waitForTimeout(400) and waitForTimeout(900) with polls or navIdle before merge.

## #24 tfa-bughunt-1129-1617-general-1130-1616 (6cb72af9) [TESTS ONLY] FIX FIRST
keep tests/codex-tfa-dumbbell-unit.spec.ts (a pound range restored as kilograms, GymEquipment.tsx:33,51); drop src/db/__tests__/codex-tfa-run-backup.test.ts (restore design), tests/codex-tfa-offline-demo.spec.ts (same as #29) and tests/codex-tfa-run-activation.spec.ts (same as #50).

## #25 tfa-audit-audit-theme-backup-and-restore-20261130-1130-1115 (9a139448) [TESTS ONLY] REJECT
expects a backup to restore an unfinished run, but backup.ts:36-37 drops unfinished runs on purpose; its it.fails at line 25 and 29 have no reason comment. Needs G's decision. Duplicate of #39.

## #26 tfa-bughunt-1130-1111-general-1130-1642 (e9781aee) [TESTS ONLY] REJECT
copies of #24's tests plus the removed-draft duplicate.

## #27 tfa-audit-audit-theme-speed-and-memory-20261129-1130-1238 (13884478) [TESTS ONLY] REJECT
wall clock budget (2 s, performance.now) and a 100 x 7200 point fixture in unit and phone specs: slow and flaky by design.

## #28 tfa-audit-audit-theme-intake-and-onboarding-20261129-1130-1140 (94f9de67) [TESTS ONLY] FIX FIRST
keep tests/codex-tfa-redo-schedule.spec.ts (a stale redo draft at its reveal resumes, IntakeScreen.tsx:~103); drop src/db/__tests__/codex-tfa-intake-answers.test.ts (test 1 repeats #13's bug, test 2 contradicts the documented saveIntake rule 'apply only while no workout was logged').

## #29 tfa-audit-audit-theme-offline-and-updates-20261130-1130-1211 (e9e9d522) [TESTS ONLY] APPROVE
unvisited Quick exercise has no photos offline after first load (useWarmPlanPhotos warms only the current plan). Real.

## #30 tfa-audit-audit-theme-touch-targets-and-gestures-202-1130-1530 (6673cf69) [TESTS ONLY] APPROVE
vertical edge gesture taps the button under the release point and the strip blocks vertical pan (EdgeSwipe.tsx onUp; EdgeSwipe.module.css:8). Real.

## #31 tfa-bughunt-1128-1459-weights-1130-1544 (56953e50) [TESTS ONLY] REJECT
dumbbell-unit spec copy (fragile .first() button) plus removed-draft duplicate.

## #32 tfa-bughunt-1129-1241-weights-1130-1607 (055447d8) [TESTS ONLY] REJECT
dumbbell-unit spec copy plus removed-draft duplicate.

## #33 tfa-audit-audit-commits-20261130-2-1130-0955 (e31ba17e) [TESTS ONLY] APPROVE
a partial or swapped plan day is treated as the 'last time' for the vs-last percent (vsLast.ts:30-34). Real by the no bad data rule; the helper read it as partly deliberate: mention to G when merging.

## #34 tfa-audit-audit-screen-plans-20261129-1130-1020 (da3f03ea) [TESTS ONLY] APPROVE
a saved generated plan disappears from Plans once a curated plan is chosen (PlansScreen.tsx:26,43-52). Real.

## #35 tfa-audit-audit-theme-text-130-and-voiceover-2026112-1130-1249 (ab04931a) [TESTS ONLY] REJECT
duplicate of #50.

## #36 tfa-bughunt-1130-0055-saving-1130-1626 (aa674842) [TESTS ONLY] REJECT
removed-draft duplicate (see #19).

## #37 tfa-audit-audit-screen-run-20261129-1130-1044 (85d549da) [TESTS ONLY] FIX FIRST
both bugs real (runEngine.ts:284-287 Start allowed while restoring; :351-357 failed Discard loses the summary). Add a one line reason comment directly above the it.fails inside the for loop (line 34) and above the one at the Discard test; skip-reasons.test.ts flags line 34.

## #38 tfa-audit-audit-theme-history-and-records-20261129-1130-1134 (b838c90e) [TESTS ONLY] FIX FIRST
keep src/lib/run/__tests__/codex-tfa-uneven-record.test.ts (fastest 5 km window never starts between samples, efforts.ts); drop tests/codex-tfa-warmup-uncertainty.spec.ts (same bug as #5 test 1).

## #39 tfa-audit-audit-theme-backup-and-restore-20261129-1130-1113 (3f55872a) [TESTS ONLY] REJECT
same as #25 (shorter copy); no reason comments on its it.fails.

## #40 tfa-audit-audit-commits-20261129-11-1130-0930 (d0893845) [TESTS ONLY] REJECT
same as #15.

## #41 tfa-audit-audit-theme-offline-and-updates-20261129-1130-1155 (4060e53f) [TESTS ONLY] REJECT
update-assets spec needs a dist build, starts its own HTTP server, waitForTimeout(500), 90 s; offline-quick-demo depends on one named exercise appearing in 12 deck cards and a 60 s cache poll. #29 covers the offline demo bug.

## #42 tfa-bughunt-1128-1328-general-1130-1537 (958359cb) [TESTS ONLY] REJECT
dumbbell-unit spec copy plus removed-draft duplicate.

## #43 tfa-audit-audit-theme-speed-and-memory-20261130-1130-1247 (c3b297af) [TESTS ONLY] APPROVE
records check reads every past session (history.ts:312, quadratic) and History and Finish awards load every run's route points (runs.ts:54, finishEarned.ts:48). Real, counts reads (no clock).

## #44 tfa-audit-audit-theme-security-and-privacy-20261129-1130-1224 (3fba4722) [TESTS ONLY] FIX FIRST
keep src/lib/__tests__/codex-tfa-feedback-privacy.test.ts (lowercase names in a report reach the phone alert, mask.ts:224-231); drop tests/codex-tfa-map-privacy.spec.ts (contradicts SPEC 12.10, waitForTimeout(2000)).

## #45 tfa-bughunt-1129-0134-tests-1130-1551 (a5e26bdc) [TESTS ONLY] REJECT
runs 'playwright test --list' inside Vitest (slow, 30 s), checks a harness limit documented in tests/helpers/monkey.ts:19-20.

## #46 tfa-bughunt-1128-1312-tests-1130-1535 (af6f89aa) [TESTS ONLY] REJECT
device-matrix test asserts the default run must not filter to @matrix, but playwright.config.ts does that on purpose (PW_FULL_MATRIX); plus two removed-draft/draft-conflict tests that SV2fix2 changes.

## #47 tfa-bughunt-1129-0230-general-1130-1557 (61db6996) [TESTS ONLY] REJECT
dumbbell-unit spec copy plus removed-draft duplicate.

## #48 tfa-bughunt-1130-0604-weights-1130-1628 (96a26d76) [TESTS ONLY] REJECT
dumbbell-unit spec copy plus draft-removal duplicate.

## #49 tfa-bughunt-1129-1312-tests-1130-1614 (10fefc1c) [TESTS ONLY] REJECT
device-matrix (design, see #46) and draft-removal duplicate.

## #50 tfa-bughunt-1130-1039-tests-1130-1634 (f27287dc) [TESTS ONLY] FIX FIRST
keep tests/codex-tfa-run-accessibility.spec.ts (End and Unlock hold buttons do nothing on an assistive click: HoldButton.tsx has no onClick, useHold.ts); drop src/lib/__tests__/codex-tfa-device-matrix.test.ts (design, see #46).

## new tests-week-20261201-1-1201-0001 (64b45cf1) [TESTS ONLY] REJECT
one of four near copies of the run-storage spec (R6 7); -4 is kept.

## new tests-week-20261201-2-1201-0306 (072a8bef) [TESTS ONLY] REJECT
hidden-run-clock duplicates tests/hidden-run-tick-r6.spec.ts; run-records toggle duplicates verify-4.6.spec.ts lines 118-123; run-start-location duplicates -3's.

## new tests-week-20261201-3-1201-0311 (caa5e633) [TESTS ONLY] FIX FIRST
keep tests/codex-week-start-location.spec.ts (R1: start map drops a stale location, new, nothing on s4-run asserts 'searching'); drop tests/codex-week-hidden-run.spec.ts (duplicate of hidden-run-tick-r6.spec.ts).

## new tests-week-20261201-4-1201-0317 (31143247) [TESTS ONLY] APPROVE
R6 (7) run autosave frees photos and retries; warns when still full; passes 14 phone runs in Codex's check. This is the kept copy of the run-storage spec.

## new tests-week-20261201-5-1201-0329 (bff470f4) [TESTS ONLY] REJECT
near copy of -4 (same file name).

## new tests-week-20261201-6-1201-0334 (f7f726bc) [TESTS ONLY] REJECT
near copy of -4 (same file name; its pause path).

## new tests-week-20261201-7-1201-0342 (49d04031) [TESTS ONLY] APPROVE
R4 (3) voice pack saved once after opening Run offline; 7 phone runs pass. Uses (window as any) like older specs.

## new tests-week-20261201-8-1201-0350 (cc6469de) [TESTS ONLY] APPROVE
finish screen: earned art online, words offline, Done works; 14 phone runs pass on Codex's base (re-check after merge: M18b/fix-m17c changed the finish screen).

## new tfa-audit-audit-commits-20261130-9-1130-1805 (f0d7c581) [TESTS ONLY] APPROVE
finish: a failed badge write hides the saved stats (expected fail, reproduced on 7 profiles); real.

## new tfa-audit-audit-theme-plans-and-schedule-202-928349-1130-2239 (2ed08635) [TESTS ONLY] APPROVE
rebuilding a plan of the same size drops a partial day from the rotation (carry.ts). Real; types read OK.

## new tfa-audit-audit-theme-reduce-motion-20261201-42961-1201-0321 (818b4527) [TESTS ONLY] FIX FIRST
bug plausible (edge swipe moves both screens under reduced motion; helper did not verify). Replace waitForTimeout(400) with navIdle or a poll before merge.

## new tfa-audit-audit-theme-speed-and-memory-20261-287897-1130-2220 (04740b21) [TESTS ONLY] REJECT
same file name and test as -975520 (kept).

## new tfa-audit-audit-theme-speed-and-memory-20261-975520-1130-2233 (c6b581cc) [TESTS ONLY] APPROVE
getActiveRun scans every finished run's route through table.filter on each autosave (runs.ts:12-15). Real; counts reads.

## new tfa-audit-audit-theme-speed-and-memory-20261-171290-1201-0403 (49bf1e0a) [TESTS ONLY] REJECT
same bug as -975520 with six prototype spies on IDB (fragile).

## new tfa-bughunt-1130-1750-saving-1130-1753 (940e5b1d) [TESTS ONLY] REJECT
removed-draft duplicate (see #19), superseded by SV2fix2.

