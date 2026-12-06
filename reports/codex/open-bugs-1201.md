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


## Added Dec 6 (batch review of Dec 6)
# New real open bugs (batch 1206; not in reports/codex/open-bugs-1201.md; s4-run b8331ec0, code reading plus scratch runs)

## Added Dec 6 (batch review of Dec 6)
- Import history on a full phone fails forever: writeImport is not wrapped in saveFreeingRoom, so the photo cache holding the last free space makes "Could not save the import. Try again." repeat | src/db/importHistory.ts:27 (called from src/screens/settings/ImportReview.tsx:119) | no test yet (Grok pwa audit 1205-0241 MAJOR; confirmed: saveFreeingRoom is used only in rowLog, runEngine, workoutStart, workoutFinish, quick, backup)
- Editing a logged set on a full phone fails forever and then blocks Finish: journal (:286), apply (:229) and the discard receipt dropMutations (:428) skip saveFreeingRoom; Finish stops while the change is pending, "Finish without it" fails on the same full store | src/db/mutations.ts:286, :229, :428; src/screens/workout/useFinish.ts:94 | no test yet (Grok pwa audit 1206-0221 MAJOR; confirmed by code reading)
- (narrow) An update that has already taken over the page is not reloaded when a workout began during the activity read: the old precache is gone, so Finish's lazy file fails to load, and Try again will not reload while a workout is active | src/pwa.ts:24-30 onNeedReload -> reloadWhenIdle; src/lib/pwaUpdate.ts:74-77; src/lib/loadRetry.ts:10 | no test yet (Grok pwa audit 1204-0819 MAJOR; R9 (2) fixed only the read order BEFORE applying, this is the reload after it; suggested fix: reload at once in onNeedReload with no storage read)
- The free-room step deletes only exercise-photos; run-voice (about 1.1 MB, opened Run) and candidate-photos stay, so a run autosave can still throw QuotaExceededError | src/lib/photoWarm.ts:15 freePhotoCache; used at src/hooks/runEngine.ts:117 and :332 | no test yet (Grok pwa audit 1204-0819 MINOR)
- Quick builder "Search the list" drops the exercises already added: it starts (or reopens) an empty workout and the kept picks and chosen minutes are lost | src/screens/quick/QuickScreen.tsx:205 pickMyself and :220 | tests/codex-tfa-builder-search.spec.ts (codex-build-tfa-audit-audit-commits-20261205-1-861162-1206-0012; reproduced: saved session holds only the searched exercise) | SPEC 20.3 addendum calls Search "the escape": G confirms it should keep the picks
- Quick builder: going Back and picking fewer minutes keeps every added exercise and Start saves the longer workout with the shorter budget (15 min budget, over 17 min of work) | src/screens/quick/builder/BuilderScreen.tsx:33 | tests/codex-tfa-builder-budget-change.spec.ts (codex-build-tfa-audit-audit-commits-20261205-6-989122-1206-0022; reproduced) | design call for G (block Start, or review and remove)
- Import dedupe drops a genuinely different second session: the session hash is built from the plan exercise, index, load type, unit and sets only, so two file exercises that map to the same plan exercise with identical sets collapse to one saved session | src/lib/import/anygymImportV1.ts:155 (hash), src/db/importHistory.ts:35 | src/db/__tests__/codex-tfa-import-distinct-sessions.test.ts (codex-build-tfa-audit-audit-theme-data-honesty-20261203-801964-1204-2043; failed for the stated reason on s4-run) | narrow
- A brand-new lifter at a full gym, 5 days, 75 min, Build muscle is offered the Classic 5 Day Split (an intermediate plan) as "Your plan" with up to 4 working sets per lift; SPEC 7.3 says new lifters get 2 to 3 sets | src/lib/intake/planPick.ts (exact-match check, about :197; experience mismatch only counts when another mismatch exists) | src/lib/__tests__/codex-tfa-beginner-plan.test.ts (codex-build-tfa-audit-audit-theme-intake-and-onboarding--399317-1204-2046; failed for the stated reason on s4-run)
- Restore (Replace) removes the old run but leaves its GPS diagnostics (phone-only coordinates) in the separate run-diagnostics database | src/db/backup.ts restoreReplace (~:166, clears only TABLE_NAMES) with src/db/runDiag.ts | src/db/__tests__/codex-tfa-replace-run-diagnostics.test.ts (codex-build-tfa-audit-audit-theme-security-and-privacy-2-802774-1204-2054; failed for the stated reason on s4-run)
- Add exercise picker: with Reduce Motion on, the row check still scales from 60% on a spring (no reduced-motion rule for .tick svg) | src/screens/workout/Picker.module.css:138 | no test yet (Grok feel audit 1204-0249 MINOR; M19e territory, not named there)
- Two coach lines say something the exercise sheet contradicts: finish-hamstrings "which the {lift} trains less" after a stiff-leg dumbbell deadlift (sheet primary is hamstrings), and swap-same "trains the same muscles" for Deadlift to Romanian Deadlift (sheet primaries differ: lower back vs hamstrings) | data/coach-facts.json:33 and :52 (roleAt in src/lib/coachFacts.ts:135) | no test yet (Grok honesty audit 1204-0947, both MINOR)

## Not new (already queued)
- targetsOf stamps a lift's movement-pattern targets instead of the sheet's primaries, so Romanian or barbell deadlift sets mark Back and Legs "Trained today" | src/db/training.ts:36 | codex job 37-TF1-muscles (build-TF1-muscles-1204-2229, TESTING); also its MINOR data/coach-facts.json:10 (press "front and side")
- Weekly "Which days this week?" reopens after a refresh | job 42-TF1-weekdismiss, branch below
