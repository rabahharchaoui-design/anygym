STATUS: HANDLED by Claude Dec 21: NOT MERGED (its suite has 1 new failure and Codex says it is not ready). Three of the five decisions are built on the branch (saved generated plan, new lifter, active gym on rebuild); the other two need code only Claude changes (fixed plan Day 5: Finish reconciliation; unfinished run in a backup: the SV4 snapshot) and are now Claude items TF1-day5 and TF1-runbackup.
# Codex backup build of PLAN item TF1-decisions
Branch: codex-build-TF1-decisions-1221-0003 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-decisions-1221-0003
Changes:  8 files changed, 47 insertions(+), 14 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  619 passed | 1 skipped (620);Tests  6724 passed | 97 expected fail | 2 skipped (6823);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8534 tests: 9 failed, 1059 skipped, 7466 passed (1.2h) (71 min) Rerun of the 9 failed: 4 passed on a second try (flaky), 5 fail again Of the 5: 2 fail the same way before this change (codex-build-TF1-decisions-1221-0003^ at f0702a51), 3 are NEW Of the 3 new: 2 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  iPhone SE|tests/motion-3.5w.spec.ts|round 2: past the intake › M4 Quick workout: a target row (PLAN Q3a1, the idea card before it) answers the press and grows into the deck (nav.ts expand), and Back folds it away @matrix
Finished Dec 21 02:16, 81 min in all

## Codex notes
**Saved data:** No stored-data or backup format changed. The unfinished-run backup decision remains unfinished because restoring it safely requires changes to the protected SV4 backup snapshot.

This build is **not ready for handoff**: two decisions are blocked by protected code, the resumed full-redo case remains uncertain, and the broad phone run timed out.

- **Saved generated plan:** [proof test](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-saved-generated-plan.spec.ts) passes on all seven profiles; [PlansScreen.tsx:31](/Users/rabah/projects/anygym-codex-build/src/screens/plans/PlansScreen.tsx:31) lists saved plans after a curated pick.
- **New lifter:** [proof test](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-tfa-beginner-plan.test.ts) passes; [planPick.ts:27](/Users/rabah/projects/anygym-codex-build/src/lib/intake/planPick.ts:27) limits new lifters to beginner curated choices, with a beginner-generated plan when needed.
- **Fixed-plan Day 5:** [proof test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-fixed-plan-pass.test.ts) still has an expected failure; the fix requires protected Finish reconciliation code.
- **Unfinished-run backup:** [existing backup test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/backup-run-4.4b.test.ts) documents the current dropping behavior; no fix or round-trip tests were added because they require protected backup code.
- **Active gym on rebuild:** [proof test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tf1-redo-active-gym.test.ts) passes for fresh redo answers; [intake.ts:208](/Users/rabah/projects/anygym-codex-build/src/db/intake.ts:208) reads the active gym, and [IntakeScreen.tsx:133](/Users/rabah/projects/anygym-codex-build/src/screens/intake/IntakeScreen.tsx:133) refreshes a focus draft. A resumed full questionnaire draft after a gym switch remains unverified.

The final Vitest run passed **6,724 tests** with **97 existing expected failures** and **2 skipped**. `npm run build` passed. Focused phone batches passed, including the saved-plan proof and the corrected intake cases. The broader phone request stopped at the helper’s 20-minute limit without pass or failure counts, so full phone coverage remains unverified.

Changes are uncommitted. The modified files are the four app files and five proof or regression test files linked above, including [the intake phone spec](/Users/rabah/projects/anygym-codex-build/tests/intake-3.3.spec.ts).
## Fix round (Dec 21 02:18)
Codex made no changes. Left for Claude's review.
