# Real, still open app bugs pinned by the kept expected-fail tests (s4-run, Dec 1; code reading only)
Format: what the user sees | where | test file (branch) | already covered?
"No PLAN item" means grep of PLAN.md and .loop-tools/codex-jobs/ found nothing but the 89-tfa-* job that wrote the test.

## Saving and data
- A late save of an earlier exercise replaces the later exercise's rest timer and "set done" chip | src/screens/workout/useAfterSet.ts onLogged (unguarded setRest/showChip) | src/screens/workout/__tests__/codex-tfa-delayed-set-ui.test.ts (#6) | No PLAN item.
- A failed "shorten to N minutes" write clears the chosen time and opens the full workout with no message | src/screens/today/startBudget.ts applyNextStart (writeNextStart(null) before the awaited write) | src/screens/today/__tests__/codex-tfa-start-budget.test.ts + tests/codex-tfa-start-budget.spec.ts (#7) | No PLAN item.
- Review deck: a decision already made comes back as undecided while an earlier save settles; the last exercise cannot be marked Wrong muscles or exported | src/screens/review/useCandidateReview.ts decide(); ReviewScreen.tsx all-done branch (~88-120) | tests/codex-tfa-review.spec.ts (#4) | No PLAN item.
- Finish screen hides the saved sets and totals when the badge write fails (storage full) and never retries | Finish badge write path (src/db/finishEarned.ts badges, ~line 89; not line-checked) | tests/codex-tfa-finish-badge-write.spec.ts (codex-build-tfa-audit-audit-commits-20261130-9) | No PLAN item.
- Lowercase personal words in a bug report reach the phone alert (SPEC 24) | src/lib/reporting/mask.ts:224-231 (maskNames needs capitals) | src/lib/__tests__/codex-tfa-feedback-privacy.test.ts (#44, FIX FIRST) | No PLAN item.
- Records check reads every past session per lift (quadratic); History and Finish awards load every run's full route | src/db/history.ts:312; src/db/runs.ts:54; src/db/finishEarned.ts:48 | src/db/__tests__/codex-tfa-record-scaling.test.ts, codex-tfa-run-summaries.test.ts (#43) | No PLAN item.
- Every run autosave scans all finished runs with their routes to find the open run | src/db/runs.ts:12-15 getActiveRun (table.filter) | src/db/__tests__/codex-tfa-active-run-scan.test.ts (-975520) | No PLAN item.
- Removed draft comes back from a stale cache (SV2 territory) | src/lib/drafts.ts:210 | 11 duplicate removed-draft tests (all REJECT) | Covered: PLAN SV2, Codex job SV2fix2 (durable removal markers); re-add one test only if SV2fix2 does not fix it.

## Run
- Run setup read failure leaves the Run screen with no Retry | src/hooks/useRunSetup.ts:20-23 | tests/codex-tfa-read-errors.spec.ts test 1 (#8, FIX FIRST keeps it) | No PLAN item.
- Start is allowed while a saved run is still being restored (a new run replaces it); a failed Discard loses the summary and cannot retry | src/hooks/runEngine.ts:284-287 and :351-357 | src/hooks/__tests__/codex-tfa-run-safety.test.ts + tests/codex-tfa-run-discard.spec.ts (#37, FIX FIRST: add reason comments) | No PLAN item.
- Stopped time (auto-pause) counts inside fastest 5 km and ghost comparison | src/lib/run/efforts.ts (timestamps, Run.timedM unused) | src/lib/run/__tests__/codex-tfa-auto-pause-efforts.test.ts (#12) | No PLAN item.
- Fastest 5 km window never starts between GPS samples, so a faster real effort is missed | src/lib/run/efforts.ts bestEffortSec | src/lib/run/__tests__/codex-tfa-uneven-record.test.ts (#38, FIX FIRST keeps it) | No PLAN item.
- End and Unlock hold buttons do nothing for a VoiceOver activation | src/ui/HoldButton.tsx (no onClick), useHold.ts | tests/codex-tfa-run-accessibility.spec.ts (#50, FIX FIRST keeps it) | No PLAN item (SPEC 12.2 / 13.3).

## Plans and Quick
- Finishing Day 5 of a fixed plan first wraps the week early | src/lib/plans.ts:372-377; src/lib/plan/carry.ts fresh() | src/db/__tests__/codex-tfa-fixed-plan-pass.test.ts (#14) | No PLAN item.
- Rebuilding a plan of the same size drops a part-done day from the rotation | src/lib/plan/carry.ts carryPlace | src/lib/__tests__/codex-tfa-plan-partial-rebuild.test.ts (-928349) | No PLAN item.
- "+N% vs last time" compares against a partial or swapped plan day (also Grok MAJOR across generated plan days) | src/lib/vsLast.ts:30-34; src/db/finishEarned.ts:90; src/data/planFamily.ts:17 | src/lib/__tests__/codex-tfa-plan-volume-comparison.test.ts (#33) | No PLAN item; Part B lists it as new.
- A saved generated plan vanishes from Plans after choosing a curated plan | src/screens/PlansScreen.tsx:26,43-52 | tests/codex-tfa-saved-generated-plan.spec.ts (#34) | No PLAN item.
- A failed plan preview read leaves a blank screen (no Back, no Retry) | src/screens/quick/QuickScreen.tsx:261 | tests/codex-tfa-plan-preview-read.spec.ts (#11) | No PLAN item.
- History: imported uncertain warm-up shows no "Not sure"; imported workouts list newest first instead of file order | src/screens/history/HistoryDetail.tsx:63; src/db/history.ts:224 | tests/codex-tfa-history-import.spec.ts (#5) | HT1 touches Quick titles only; no PLAN item.
- Quick: a hidden ("Never show") exercise returns when the idea is reopened (likely real, not line-verified) | src/screens/quick/QuickScreen.tsx ideas memo | tests/codex-tfa-quick-audit.spec.ts one test (#20, FIX FIRST keeps it) | Q3a1/Q8 rebuild this screen; check there.

## Intake and gyms
- "Skip the rest" on the Easy-on question throws away the Knees just selected | src/lib/intake/funnel.ts:317-321 | src/lib/__tests__/codex-tfa-intake-skip.test.ts (#13) + tests/codex-tfa-intake.spec.ts test 1 (#2) | No PLAN item.
- Settings "Schedule" resumes an older unfinished redo that sits at its reveal | src/screens/intake/IntakeScreen.tsx ~103 mine() | tests/codex-tfa-redo-schedule.spec.ts (#28) | No PLAN item.
- A focus change rebuilds from the saved gym, not the active home gym | src/db/intake.ts:195-210 redoAnswers | src/db/__tests__/codex-tfa-intake-rebuild.test.ts (#13) | No PLAN item (G1b is about new gyms).
- Undo of a gym unit change also reverts a later plate color choice | src/db/equipment.ts:122 | src/db/__tests__/codex-tfa-gym-units.test.ts undo test (#22, FIX FIRST) | No PLAN item.
- Clearing the heaviest dumbbell keeps the old rack saved | src/screens/settings/GymEquipment.tsx:56 | tests/codex-tfa-gym-settings.spec.ts test 1 (#22) | No PLAN item.
- A pound dumbbell range is restored as kilograms after the unit changed in another tab | GymEquipment.tsx:33,51; gymList.ts:56 | tests/codex-tfa-dumbbell-unit.spec.ts (#24) | No PLAN item.
- The dev load preview writes into the real active gym | src/components/load/EquipmentWeightSheet.tsx:62 via screens/dev/LoadsDevScreen.tsx | tests/codex-tfa-load-preview.spec.ts (#17) | Dev screen only; No PLAN item.

## Accessibility, motion, offline
- Turning Reduce Motion on while the app is open still slides the tab indicator | src/ui/TabBar.tsx:23,48-51 (reads the preference once; useReducedMotionLive.ts exists unused here) | tests/codex-tfa-live-tab-motion.spec.ts (#23, FIX FIRST: sleeps) | M19e (Reduce Motion) is the nearest item; it does not name the tab bar.
- Under Reduce Motion the edge swipe still moves both screens (reported, not verified by the helpers) | edge swipe code | tests/codex-tfa-reduced-edge-swipe.spec.ts (-42961, FIX FIRST) | M19e nearest.
- A vertical edge gesture taps the button under the release point, and the edge strip blocks vertical panning | src/ui/EdgeSwipe.tsx onUp; EdgeSwipe.module.css:8 | tests/codex-tfa-edge-vertical.spec.ts (#30) | M19b (tap targets) nearest; not named.
- A Quick exercise not in the current plan has no photos offline after first load | useWarmPlanPhotos (warms only the current plan) | tests/codex-tfa-first-offline-demo.spec.ts (#29) | R2 (offline) covered the plan only.

## Not bugs (design conflicts, asked of G, no test merged)
- GPS gap counts as moving time for 15 s (PLAN 4.4a), backup drops unfinished runs (backup.ts:36-37), tile requests reveal the area (SPEC 12.10), CI runs only @matrix on Android (playwright.config.ts), exercise name unpinned at 320 (M17), gym unit change restarts dumbbell rack (equipment.ts:80-88).


## Added Dec 2 (batch review of Dec 2)
# New real open bugs pinned by kept tests (batch 1202; not in reports/codex/open-bugs-1201.md)
- A failed live read of the active gym keeps the old gym on screen and the foreground retry never runs (error handler is empty and `unsubscribe` stays set) | src/db/useActiveGym.ts:28 and :36 | src/db/__tests__/codex-tfa-active-gym-read.test.ts (codex-build-tfa-audit-audit-theme-empty-and-error-states-273527-1201-0408)
- Up next offers ideas when the profile or training history read failed, so a saved easy-on (knee) preference is ignored (ready:true with error is treated as empty) | src/screens/workout/UpNext.tsx:32-43 | src/screens/workout/__tests__/codex-tfa-up-next-read-errors.test.ts (...empty-and-error-states-970175-1201-2229)
- Cardio answer "None" is ignored when a curated plan is offered as the match: Stair climbing, Jump rope and Cycling finishers still come with five-day-split | src/lib/intake/planPick.ts (never reads cardio); data/plans/five-day-split.json | src/lib/__tests__/codex-tfa-intake-cardio.test.ts (...intake-and-onboarding--381925-1201-0410)
- Kept-day schedule recovery ignores an earlier FULL workout of the same day, not just its own part-done one (low severity; docs say only the part-done workout is ignored) | src/db/schedule.ts:29 | src/db/__tests__/codex-tfa-kept-day-recovery.test.ts (...plans-and-schedule-202-949359-1201-0804)
- (Grok pwa audit) Finish on a full phone fails forever, the workout stays open: finishWorkout is not wrapped in saveFreeingRoom/freePhotoCache | src/screens/workout/useFinish.ts:77 -> src/db/workoutFinish.ts:71 | no test yet (Grok claim, code-read confirmed; R6(7) and R7(4) do not cover it)
- (Grok pwa audit) Restore backup on a full phone fails forever | src/screens/settings/RestoreSheet.tsx:48; src/db/backup.ts:158,223 | no test yet
- (Grok honesty audit, MINOR) Level up "two weeks in a row" wrong across a DST change (week before = start minus 168 h) | src/lib/coach/levelUp.ts:91 | no test yet


## Added Dec 3 (batch review of Dec 3)
# New real open bugs (batch 1203; not in reports/codex/open-bugs-1201.md; s4-run a069bb6f, code reading)
- Start on Today or a plan day fails forever when the photo cache holds the last free space (no saveFreeingRoom, unlike log set, Finish, Restore, run) | src/db/workoutStart.ts:28 and :65 (shown as "Could not start a workout" at TodayScreen.tsx:338) | src/db/__tests__/codex-tfa-start-quota.test.ts, 2 expected fails (codex-build-tfa-grok-pwa-quota-1203-1203-1004; ran in scratch worktree: 2 expected fail)
- Toast "Set removed / Undo" sits only 8 px above the bottom while Log set is pinned there (about 60 px tall), so the toast covers the words Log set and a tap hits Undo | src/screens/workout/WorkoutScreen.tsx:175 (bottom falls to '8px' with an exercise open and no rest bar); ExerciseView.module.css:71 | no test yet (Grok feel audit 1203-0230, code-read confirmed)
- A new version can be applied in the instant a workout is started during the slow second activity read: getActiveSession finishes first, the workout row is written, then the all-runs scan (getActiveRun) returns, and nothing reads the workout again; the old precache is deleted and Finish later fails to load its chunk (narrow window, grows with run history size) | src/pwa.ts:11-13 appActivity (Promise.all of two separate reads); src/lib/pwaUpdate.ts:70-77 | no test yet (Grok pwa audit 1203-0652 MAJOR 1; the TF1-data indexed getActiveRun fix only shrinks the window)
- Owner Review: a replaced candidate photo at the same path keeps showing the old one (CacheFirst, no per-file version) | vite.config.ts:196-201; src/lib/photoVersion.ts:45 (only ex/ is versioned); src/lib/candidates/build.ts:34 | no test yet (Grok pwa audit 1203-0652 MINOR; owner tool only)
