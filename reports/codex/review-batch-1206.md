# Batch review 1206 (s4-run b8331ec0). Started. 11 codex builds (6 app code TF1-*, 5 tests only), 10 grok audits.

## PROGRESS (partial, written before pw result)
- scratch worktree /tmp/wrev1206 (s4-run b8331ec0). All 5 tfa tests-only: merge clean, tsc 0 errors, scripts/__tests__ 73 pass.
- vitest-level tfa tests (import-distinct 801964, beginner-plan 399317, replace-run-diag 802774) each verified: marker removed -> fails for stated reason on s4-run. SPEC 7.3 sets new 2 to 3; planPick.ts:197 gives a new lifter the Classic 5 Day Split (curated, intermediate).
- builder-search 861162: QuickScreen.tsx:205 pickMyself() (builder Search the list) starts a fresh empty workout, builder selections lost: real. builder-budget 989122: pw result pending.
- App code TF1: merge-tree: gpswrap/plans/reads/staledelete/weekdismiss clean; motionlive CONFLICT in src/screens/plans/CoachTips.tsx (M17g changed it).
- verify files (.loop-tools/verify): plans PASS vs base 7ad63d41; reads PASS vs 7002096d; staledelete PASS vs 3e37742f; weekdismiss PASS vs b8331ec0 (= current head); gpswrap + motionlive NOT FINISHED.
- staledelete is actually tests only (no app code; 3 it.fails; Codex says fix blocked).
- Grok handoff: only a note queuing weekdismiss (Jiffy #9 CONFIRMED). No Grok verdict on the others.

## PART B (Grok, 14 reports NEW; code at s4-run b8331ec0)
- run x4 (1203-2242, 1204-1453, 1205-1345, 1206-1317), feel 1204-1915, feel 1205-2206: "No real problems found" (nothing to verify).
- honesty 1205-0702, honesty 1206-0905: no findings written (audit text ends mid-investigation, no verdict). Nothing to verify.
- pwa 1204-0819 MAJOR src/pwa.ts:32 post-activation reload skipped when a workout began during the activity read; old precache already deleted so Finish chunk fails and Try again will not reload (loadRetry.ts retryWay: workout active -> in-place). R9(2) only fixed the PRE-activation read order (appActivity). REAL, residual and narrow. New.
- pwa 1204-0819 MINOR photoWarm.ts:15 freePhotoCache deletes exercise-photos only (run-voice ~1.1 MB and candidate-photos kept). run-voice has purgeOnQuotaError in SW only. REAL MINOR, new.
- pwa 1205-0241 MAJOR importHistory.ts:28 writeImport not wrapped in saveFreeingRoom (grep: saveFreeingRoom used only in rowLog, runEngine, workoutStart, workoutFinish, quick, backup, storageFull). REAL, new, not in PLAN/open-bugs.
- pwa 1206-0221 MAJOR mutations.ts journal (:286) / apply (:229) / dropMutations (:428) not wrapped in saveFreeingRoom. REAL, new.
- feel 1204-0249 MAJOR DayList.module.css:270 Continue hidden by rest bar: NOT REAL. Ran it on iPhone 15 WebKit in the scratch worktree: day list of 16 exercises, rest running: pill y 523-579, rest bar y 595-659, elementFromPoint at the pill centre = start-next. WebKit's sticky inset counts the scroller padding (the CSS comment at DayList.module.css:345 says so).
- feel 1204-0249 MINOR Picker.module.css:138 .tick svg scale spring, no reduce-motion rule (base.css only handles .pressable). REAL MINOR; M19e territory, not named there. New.
- honesty 1203-2035 MAJOR training.ts:36 targetsOf uses pattern targets: REAL (ran profileFor: Barbell_Deadlift targets [hamstrings,glutes,lower back], sheet focus [lower back]; RDL focus [hamstrings]). ALREADY PLANNED: codex job 37-TF1-muscles (build-TF1-muscles-1204-2229, TESTING). MINOR coach-facts.json:10 same job.
- honesty 1204-0947 MINOR coach-facts.json:33 finish-hamstrings and :52 swap-same ("trains the same muscles"): both texts present, REAL MINOR (sheet primaries differ), no job/PLAN. New.

## FINAL HEADERS (parseable)

## tfa-audit-audit-commits-20261205-1-861162-1206-0012 (ca8cce5b) [TESTS ONLY] APPROVE
test.fail spec reproduced on iPhone 15 (saved session holds only the searched exercise, kept pick lost); tsc 0 errors, scripts tests 73 pass, merge clean, no sleeps; SPEC 20.3 calls Search "the escape" so G may decide keep-vs-leave.

## tfa-audit-audit-commits-20261205-6-989122-1206-0022 (0cbec971) [TESTS ONLY] APPROVE
test.fail spec reproduced (15 min budget session started with 2 exercises over 17 min); tsc 0, merge clean, no sleeps; the asserted rule (do not start unresolved) is the audit's, not literal SPEC text.

## tfa-audit-audit-theme-data-honesty-20261203-801964-1204-2043 (01f093e9) [TESTS ONLY] APPROVE
it.fails with reason comment fails on s4-run at "length 2 but got 1" (import hash collides for two reviewed sessions with identical sets); generic names, tsc 0, merge clean.

## tfa-audit-audit-theme-intake-and-onboarding--399317-1204-2046 (bf0b84ba) [TESTS ONLY] APPROVE
it.fails with reason comment fails on s4-run with working sets 4,3,3,.. for a new lifter (SPEC 7.3: 2 to 3); tsc 0, merge clean.

## tfa-audit-audit-theme-security-and-privacy-2-802774-1204-2054 (24650175) [TESTS ONLY] APPROVE
it.fails with reason comment fails on s4-run (old run's diagnostic fix still present after Replace); tsc 0, merge clean.

## TF1-staledelete-1205-0520 (1f11c4b8) [TESTS ONLY] FIX FIRST
no app code (Codex says fix blocked); the 3 it.fails fail for the stated reason, but the branch edits the existing extraSets.test.ts (global vi.mock of react plus a copy of test 1 of codex-tf1-stale-delete.test.ts): keep codex-tf1-stale-delete.test.ts only.

## TF1-gpswrap-1205-0005 (db0a803f) [TOUCHES APP CODE] NEEDS FULL REVIEW
## TF1-weekdismiss-1206-1200 (4db46a76) [TOUCHES APP CODE] NEEDS FULL REVIEW
## TF1-reads-1203-1532 (7f5863f1) [TOUCHES APP CODE] NEEDS FULL REVIEW
## TF1-motionlive-1204-1427 (a2edb131) [TOUCHES APP CODE] NEEDS FULL REVIEW
## TF1-plans-1202-1945 (f3c1a4a4) [TOUCHES APP CODE] NEEDS FULL REVIEW

(details in the final report; scratch worktree removed; outputs: /tmp/codex-batch-approved-1206.txt, /tmp/codex-batch-realbugs-1206.md)
