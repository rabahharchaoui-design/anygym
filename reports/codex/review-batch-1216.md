# Codex TF1 batch triage (read-only), s4-run=eeb04585, Wed Dec 16 12:23:54 ChST 2026

## 1. codex-build-TF1-quickundo-1215-2337  head 12f128ff
- Verify: .loop-tools/verify/...quickundo-1215-2337.txt line 7 "RESULT: PASS (no new failures)", run at 12f128ff = head (matches).
- Grok review: no Grok review found (nothing in reports/grok; handoff line 12 only says "STATUS: NEW", line 79 only says the job was queued).
- Orchestrator earlier verdict: none (not named in review-batch-1206/1208/1210/1211/1212).
- merge-tree vs s4-run: CONFLICT in src/screens/quick/QuickScreen.tsx and src/screens/quick/useHide.ts.
- Non-test files: src/db/quick.ts (+QuickActiveConflict, requireNew flag), src/screens/quick/QuickScreen.tsx, src/screens/quick/builder/BuilderDeck.tsx, src/screens/quick/useHide.ts (8 files, +57/-17 incl tests).
- Proof tests it un-pins: tests/codex-tfa-hide-swap-undo.spec.ts and tests/codex-tfa-builder-active-tab.spec.ts are ALREADY un-pinned on s4-run (0 test.fail; fixed by 8969f843, so those two bugs are already fixed on s4-run). tests/codex-tfa-builder-budget-change.spec.ts is STILL pinned on s4-run (1 test.fail) = bug still open. Branch also adds a unit test in src/db/__tests__/codex-built-workout-commit.test.ts (race on startBuilt with requireNew).
- Verdict: NEEDS FIX (rebase onto s4-run: drop the Hide-undo and active-tab parts that 8969f843 already fixed, resolve QuickScreen.tsx/useHide.ts, keep only the builder budget change fix + its test un-pin; needs fresh verify and a Grok review). Not merge-ready as is. Partially SUPERSEDED.

## 2. codex-build-TF1-photoundo-1210-1915  head c0fefb46
- Verify: line 7 "RESULT: PASS (no new failures)", run at c0fefb46 = head (matches).
- Grok review: no Grok review found (reports/grok and ~/anygym-handoff.md only list it in the Codex lane line, no verdict).
- Orchestrator earlier verdict: none (branch not named in review-batch-1206/1208/1210/1211/1212).
- merge-tree vs s4-run: clean.
- Non-test files: src/db/profilePhoto.ts (+restorePhotoIfEmpty), src/hooks/useYou.ts (putPhotoBack uses it), src/screens/settings/YouHeader.tsx (+1 line "Photo saved" toast). 5 files +81/-4.
- Proof tests: it un-pins nothing; it ADDS new tests (src/db/__tests__/profilePhoto-you1.test.ts x2, tests/you-name-photo-you1.spec.ts x1). See next line for whether the bug is still open on s4-run.
- Bug open on s4-run: yes, confirmed. s4-run src/hooks/useYou.ts:24 still has putPhotoBack = savePhoto(row, ...) (an old Undo overwrites a newer photo); no restorePhotoIfEmpty on s4-run. There is no pinned it.fails/test.fail for it; the proof is a new passing test on the branch.
- Note: the branch adds a new toast text "Photo saved" in YouHeader.tsx (wording change, not confirmed against the PLAN/SPEC copy rules).
- Verdict: NEEDS GROK REVIEW ONLY (verify PASS at head, clean merge, bug still open; no Grok verdict and no orchestrator review found; check the "Photo saved" toast wording).
- Update to block 2: ~/anygym-handoff.md line 32 (Claude note Dec 14, 8:55 PM) says "Still waiting on Grok's review to merge: TF1-photoundo (PASS for c0fefb46), TF1-staleedit (PASS, one wording change), TF1-intakeunits (drop the ImportReview line, fresh suite)." So no Grok verdict yet; Claude's own code review passed photoundo (handoff line 46: "passed my code review: 16 app lines ... 'Photo saved'"), so the toast wording was intended.

## 3. codex-build-TF1-staleedit-1211-1334  head 5b18b13b
- Verify: line 7 "RESULT: PASS (no new failures)", run at 5b18b13b = head (matches).
- Grok review: no Grok review found. Handoff line 32: "Still waiting on Grok's review to merge: ... TF1-staleedit (PASS, one wording change)".
- Orchestrator earlier verdict: handoff line 39 (Claude, Dec 11 4:40 PM): "AGREE ... One wording fix I ask for before merge: the notice says 'That set was deleted in another tab' ... make it 'That set was deleted. Your edit was not saved.'" Not in reports/codex/review-batch-*.md.
- merge-tree vs s4-run: clean.
- Non-test files: src/screens/workout/useSetEdits.ts only (+12/-2). Branch still contains the OLD wording 'That set was deleted in another tab. Your edit was not saved.' (seen in the diff), so the asked wording change is NOT done.
- Proof tests: adds new src/screens/workout/__tests__/tf1-stale-edit.test.ts and tests/tf1-stale-edit.spec.ts (neither exists on s4-run; no pinned test). Bug still open on s4-run: yes, confirmed (s4-run useSetEdits.ts ~line 38-46 awaits the write and returns 'saved' without checking the set still exists).
- Verdict: NEEDS FIX (change notice wording to "That set was deleted. Your edit was not saved." and update the tests that assert it; then fresh verify since head changes) plus Grok review.

## 4. codex-build-TF1-intakeunits-1211-0837  head e334f573 (2 commits: d583aecd build + e334f573 fix round)
- Verify: line 7 "RESULT: PASS (no new failures)", run at e334f573 = head (matches). Base of that run was d70abadc (old), so Claude asked for a fresh suite.
- Grok review: no Grok review found. Handoff line 32 and line 35 (Claude note Dec 12) say "Still waiting on Grok's review ... TF1-intakeunits (drop the ImportReview line, fresh suite)".
- Orchestrator earlier verdict: reports/codex/review-batch-1212.md line 3 ("Bug REAL ... Fix ... Scope creep: ImportReview.tsx data-commit now conditional (M17 swallowTap guard) unrelated to job"); handoff line 35: "Before merge: drop its one-line change in ImportReview.tsx ... then a fresh suite and Grok's review."
- merge-tree vs s4-run: clean.
- Non-test files: src/lib/intake/sanitize.ts, src/lib/load/body.ts (+displayedBodyweight), src/lib/load/index.ts, src/screens/intake/AboutSteps.tsx, src/screens/settings/ImportReview.tsx (the unrelated line: data-commit became data-commit={plan.open.length === 0 || undefined}; still on the branch, NOT dropped). Tests: intake-3.3.test.ts (550 -> 551, follows the widened range), new intake-units-tf1.test.ts, new tests/intake-units-tf1.spec.ts. 8 files +84/-20.
- Proof tests: none pinned; adds new tests (not on s4-run). Bug still open on s4-run: yes, confirmed (s4-run sanitize.ts:18 lb max 550, height max 230; no intake-units-tf1 test, no displayedBodyweight).
- Verdict: NEEDS FIX (drop the ImportReview.tsx line, then fresh full verify on the new head) plus Grok review.

## 5. codex-build-TF1-staledelete-1205-0520  head 1f11c4b8
- Verify: line 7 "RESULT: PASS (no new failures)", run at 1f11c4b8 = head (matches), but base was Dec 5 (608 commits behind s4-run).
- Grok review: no Grok review found.
- Orchestrator earlier verdict: reports/codex/review-batch-1206.md line 41-42: "## TF1-staledelete-1205-0520 (1f11c4b8) [TESTS ONLY] FIX FIRST ... no app code (Codex says fix blocked) ... the branch edits the existing extraSets.test.ts (global vi.mock of react plus a copy of test 1 ...): keep codex-tf1-stale-delete.test.ts only."
- merge-tree vs s4-run: CONFLICT (add/add) in src/screens/workout/__tests__/codex-tf1-stale-delete.test.ts.
- Non-test files: none (src/lib/__tests__/extraSets.test.ts +24 with a global vi.mock of react and a new it.fails; new codex-tf1-stale-delete.test.ts +83).
- Proof tests: branch ADDS it.fails (pins), it does not fix anything. On s4-run the same test file already exists and has 0 it.fails (already un-pinned/fixed there).
- Verdict: SUPERSEDED (tests-only pin branch; s4-run already carries a un-pinned codex-tf1-stale-delete.test.ts and the bug is fixed there another way; merging would re-pin and conflict). Do not merge.

## 6. codex-build-TF1-swapreason-1206-1845  head 92482800
- Verify: line 7 "RESULT: PASS (no new failures)", run at 92482800 = head (matches); base was Dec 6, 521 commits behind s4-run.
- Grok review: no Grok review found (the test comment says "verified by Grok" about the bug, not a review of the build).
- Orchestrator earlier verdict: reports/codex/review-batch-1208.md line 20: "## TF1-swapreason-1206-1845 (92482800) [TOUCHES APP CODE] NEEDS FULL REVIEW (recommend MERGE AFTER A FRESH SUITE)".
- merge-tree vs s4-run: CONFLICT in src/lib/swap.ts (s4-run commit b36fcab5 PL-a, Dec 14, also moved GEAR out into ./gearWords; the branch moves it into new src/lib/swapGear.ts).
- Non-test files: src/lib/swap.ts (-54), NEW src/lib/swapGear.ts (59 lines, adds usesWord). Tests: swap-3.4.test.ts, tests/swap-3.4.spec.ts (new tests, not un-pins).
- Bug open on s4-run: see line above (s4-run swap.ts line ~181 still builds `uses ${GEAR[main].uses}`; I did not run the test to confirm the wrong label; not confirmed by execution).
- Verdict: STALE / NEEDS FIX (conflicts in swap.ts with b36fcab5; needs a rebase using the existing ./gearWords instead of a new swapGear.ts, fresh verify, then Grok review).
- Update block 6: s4-run src/lib/swap.ts swapReason uses c.requires[0]?.[0] as the 'uses' item (static read), so the seated-row label bug is still present; the fix is absent.

## 7. codex-build-TF1-weekdismiss-1206-1200  head 4db46a76
- Verify: line 7 "RESULT: PASS (no new failures)", run at 4db46a76 = head (matches); base b8331ec0 (Dec 6, stale base).
- Grok review: no Grok verdict on the build found. Handoff line 59 is Grok's bug audit (issue #9 CONFIRMED), line 60 is Claude's REQUEST to Grok to review it; review-batch-1208 line 8 says "Grok: nothing against it; Claude AGREE in handoff" (not a review verdict).
- Orchestrator earlier verdict: review-batch-1208.md line 20 "TF1-weekdismiss-1206-1200 (4db46a76) [TOUCHES APP CODE] NEEDS FULL REVIEW (MERGE AFTER FIXES: sheet cannot close when the write fails)"; line 8: "Risk: Sheet onClose now awaits a profile write; on write failure the sheet cannot be closed (shows 'Could not close this question')". The branch head still has that behavior (diff shows close() awaiting schedule.dismiss with setError and no fallback close), so the requested fix is NOT done.
- merge-tree vs s4-run: clean.
- Non-test files: src/db/schedule.ts, src/db/profileTypes.ts, src/hooks/useSchedule.ts, src/lib/plan/schedule.ts, src/screens/today/WeekScheduleSheet.tsx (7 files +58/-7 incl tests).
- Proof tests: adds a test in src/db/__tests__/schedule-3.6f.test.ts and tests/verify-3.6f.spec.ts (new, no pin). Bug open on s4-run: s4-run has no weeklyScheduleDismissedWeek (git grep empty) = fix absent (confirmed).
- Verdict: NEEDS FIX (sheet must be closable when the dismiss write fails; fresh verify, since its base is Dec 6) plus Grok review.

## 8. codex-build-TF1-reads-1203-1532  head 7f5863f1 (2 commits)
- Verify: line 7 "RESULT: PASS (no new failures)", run at 7f5863f1 = head (matches); base Dec 3 (687 commits behind s4-run).
- Grok review: no Grok review found (handoff line 60 only asks Grok to review it).
- Orchestrator earlier verdict: review-batch-1206.md line 46 "## TF1-reads-1203-1532 (7f5863f1) [TOUCHES APP CODE] NEEDS FULL REVIEW". No later verdict found.
- merge-tree vs s4-run: CONFLICT in src/db/__tests__/codex-tfa-active-gym-read.test.ts, src/db/useActiveGym.ts, src/screens/workout/UpNext.tsx, src/screens/workout/__tests__/codex-tfa-up-next-read-errors.test.ts.
- Non-test files: src/db/useActiveGym.ts, src/screens/settings/ImportReview.tsx, src/screens/workout/UpNext.tsx (5 files +21/-10).
- Proof tests it un-pins (4 it.fails -> it): codex-tfa-active-gym-read.test.ts x2 and codex-tfa-up-next-read-errors.test.ts x2. On s4-run these files already have 0 it.fails (already un-pinned), and s4-run useActiveGym.ts already has failed/retry state with the comment "Open bug TF1-reads (fix-bugs-1211b...". 
- Verdict: SUPERSEDED (s4-run already fixed TF1-reads another way, via fix-bugs-1211b; the four conflicts confirm the same lines were rewritten). Do not merge.

## 9. codex-build-TF1-data-1202-0848  head 886bf9c1
- Verify: line 7 "RESULT: PASS (no new failures)", run at 886bf9c1 = head (matches); base Dec 2 (730 commits behind s4-run).
- Grok review: no Grok review found. Handoff line 147 only says the branch already fixed bughunt #9; line 189 says ".codex-lane lists job:TF1-data, but PLAN.md has no open item with that id".
- Orchestrator earlier verdict: none (TF1-data is not named in review-batch-1206/1208/1210/1211/1212; hits there are other "data" words).
- merge-tree vs s4-run: CONFLICT in src/screens/TodayScreen.tsx, src/screens/review/useCandidateReview.ts, src/screens/today/startBudget.ts, src/screens/today/startPreview.ts, src/screens/today/__tests__/codex-tfa-start-budget.test.ts.
- Non-test files: src/db/history.ts, src/lib/reporting/mask.ts, src/screens/TodayScreen.tsx, src/screens/review/ReviewScreen.tsx, src/screens/review/useCandidateReview.ts, src/screens/today/startBudget.ts, startPreview.ts (12 files +79/-17 incl tests). Five unrelated bugs in one branch.
- Proof tests it un-pins: start-budget (spec + unit, 2): ALREADY un-pinned/fixed on s4-run (SV5 C, 3f96ec51 Dec 11) -> superseded for that part. record-scaling it.fails (src/db/__tests__/codex-tfa-record-scaling.test.ts): STILL pinned on s4-run. tests/codex-tfa-review.spec.ts 2 test.fail lines: STILL pinned on s4-run (2). Feedback-privacy mask test is new.
- Verdict: STALE (730 behind, 5 conflicting files, one of its bugs already fixed on s4-run). Needs a rebase/split to record-scaling + review + feedback privacy only, fresh verify, and a Grok review. Not merge-ready.

## 10. codex-build-TF1-plans-1202-1945  head f3c1a4a4 (2 commits)
- Verify: line 7 "RESULT: PASS (no new failures)", run at f3c1a4a4 = head (matches); base Dec 3 (704 commits behind s4-run).
- Grok review: no Grok review found.
- Orchestrator earlier verdict: review-batch-1206.md line 48 "## TF1-plans-1202-1945 (f3c1a4a4) [TOUCHES APP CODE] NEEDS FULL REVIEW". Handoff line 79 (Grok, Dec 15): "FOR G items (saved generated plan vanishing, fixed-plan day 5 wrap, beginner five-day split) stay parked." This branch's tests are two of those (saved-generated-plan spec, fixed-plan Day 5).
- merge-tree vs s4-run: CONFLICT in src/lib/__tests__/codex-tfa-plan-partial-rebuild.test.ts and src/lib/plan/carry.ts.
- Non-test files: src/lib/finishPlan.ts, src/lib/plan/carry.ts, src/screens/plans/PlansScreen.tsx (9 files +36/-27).
- Proof tests it un-pins (3): partial-rebuild "advanced partial day" test: ALREADY un-pinned on s4-run (0 fails) and carry.ts was changed on s4-run, so that part is superseded (cause of the carry.ts conflict). codex-tfa-fixed-plan-pass.test.ts (Day 5 wrap): STILL pinned on s4-run. tests/codex-tfa-saved-generated-plan.spec.ts test.fail: STILL pinned on s4-run, but this is a parked "for G" item (decision needed from G).
- Verdict: NEEDS FIX / HOLD (STALE: 704 behind, 2 conflicts; half already fixed on s4-run; the rest touches the G-parked items, so do not batch-merge until G decides). Not merge-ready.

## 11. codex-build-TF1-backgestures-1206-2012  head dfc294c7 (2 commits)
- Verify: line 6 "RESULT: PASS (no new failures)", run at dfc294c7 = head (matches); base e98ef0cf (Dec 6, 510 commits behind s4-run).
- Grok review: no Grok review found.
- Orchestrator earlier verdict: reports/codex/review-batch-1212.md line 2 ("TOUCHES APP CODE ... Scratch merge vs s4-run: CONFLICTS in AppShell.tsx, QuickScreen.tsx, BuilderScreen.tsx, Edge...") and handoff line 35 (Claude Dec 12): "TF1-backgestures (dfc294c7): conflicts with s4-run in four files; its builder Back part is already done by Q4 (src/ui/backStep.ts) and the Dec 11 back trail (src/ui/backTrail.ts); what is still open is only the edge strip's vertical scroll (EdgeSwipe touch-action and the dx<4 tap): Codex, please rebase to just that and prove pan-y on WebKit, not only Chromium." No rebased head exists (head is still dfc294c7).
- merge-tree vs s4-run: CONFLICT in src/components/AppShell.tsx, src/screens/quick/QuickScreen.tsx, src/screens/quick/builder/BuilderScreen.tsx, src/ui/EdgeSwipe.tsx (still, tonight).
- Non-test files: AppShell.tsx, QuickScreen.tsx, BuilderScreen.tsx, EdgeSwipe.tsx, EdgeSwipe.module.css (7 files +90/-26).
- Proof tests: tests/codex-tfa-edge-vertical.spec.ts still has 2 test.fail on s4-run, so the edge vertical-scroll bug is open; the builder Back test tests/codex-tf1-builder-back.spec.ts is new on the branch (its feature is already on s4-run via Q4/back trail).
- Verdict: STALE (510 behind, 4 conflicts; Claude asked for a rebase to the vertical-scroll part only with a WebKit pan-y proof, not done).

## 12. codex-build-TF1-importhash-1216-0028  head b4ba6ec5
- Verify: .loop-tools/verify/codex-build-TF1-importhash-1216-0028.txt (written Dec 16 04:22) line 7 "RESULT: PASS (no new failures)", at b4ba6ec5 = head (matches). Handoff line 11 still says TESTING (stale).
- Grok review: no Grok review found.
- Orchestrator earlier verdict: none (not in review-batch-*.md).
- merge-tree vs s4-run: CONFLICT in src/db/importHistory.ts and src/lib/import/anygymImportV1.ts (importPlan.ts auto-merges).
- Non-test files: src/db/importHistory.ts, src/lib/import/anygymImportV1.ts, src/lib/import/importPlan.ts, NEW src/lib/import/importOldNotes.ts (6 files +59/-14 incl tests).
- Proof tests it un-pins (3 it.fails -> it): src/db/__tests__/codex-tfa-intermediate-import-hash.test.ts x2 (06f377f3 hash, set-note change) and codex-tfa-legacy-import-review.test.ts x1 (skipped exercise shares legacy hash). On s4-run all of these already have 0 it.fails: fixed by b53d4d72 ("Import: an imported workout is recognised whatever hash format its stored row carries", Dec 14 and 15 open bugs) and 8969f843, which also built src/lib/import/importKnown.ts.
- Verdict: SUPERSEDED (all pinned import tests are already un-pinned and passing on s4-run via b53d4d72/8969f843; merging would conflict and duplicate a second hash fix).

# SUMMARY (s4-run 7fec8666)
- MERGE-READY: none. Every branch lacks a Grok review verdict (none found for any of the 12).
- NEEDS GROK REVIEW ONLY: photoundo (clean merge, verify PASS at head, bug still open).
- NEEDS FIX: staleedit (wording change asked, not done), intakeunits (drop ImportReview line, fresh suite), weekdismiss (sheet cannot close if write fails, stale base), quickundo (conflicts; only budget-change part still needed), swapreason (conflict in swap.ts with b36fcab5).
- SUPERSEDED: staledelete (tests-only pins, s4-run fixed), reads (fix-bugs-1211b), importhash (b53d4d72/8969f843).
- STALE: backgestures (4 conflicts, rebase to vertical scroll only asked), data (5 conflicts, one bug already fixed), plans (2 conflicts, G-parked items).
