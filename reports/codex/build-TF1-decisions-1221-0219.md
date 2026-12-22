STATUS: HANDLED Dec 22 (Grok review Dec 21, confirmed by Claude): needs fixes, not merged; redone as job 66-TF1-decisions2.
# Codex backup build of PLAN item TF1-decisions
Branch: codex-build-TF1-decisions-1221-0219 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-decisions-1221-0219
Changes:  19 files changed, 154 insertions(+), 46 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  620 passed | 1 skipped (621);Tests  6729 passed | 96 expected fail | 2 skipped (6827);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8534 tests: 8 failed, 1059 skipped, 7467 passed (1.2h) (71 min) Rerun of the 8 failed: 7 passed on a second try (flaky), 1 fail again Of the 1: 1 fail the same way before this change (codex-build-TF1-decisions-1221-0219^ at 055f4af7), 0 are NEW RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
Saved data was preserved: **no database schema or backup format changed**. The work is uncommitted and **not ready for complete handoff**.

- **Saved generated plan:** [phone proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-saved-generated-plan.spec.ts:8); the [Plans list](/Users/rabah/projects/anygym-codex-build/src/screens/plans/PlansScreen.tsx:31) now shows saved generated plans, with registry cleanup after reload. The proof passes on all seven phone profiles.
- **Beginner plan:** [unit proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-tfa-beginner-plan.test.ts:11); [plan selection](/Users/rabah/projects/anygym-codex-build/src/lib/intake/planPick.ts:26) excludes intermediate plans for a new lifter. Unit proof and updated phone case pass.
- **Day 5 first:** [unit proof](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-fixed-plan-pass.test.ts:17); [plan progression](/Users/rabah/projects/anygym-codex-build/src/lib/finishPlan.ts:66) keeps remaining days in the current week. The proof passes.
- **Unfinished-run backup:** No proof or fix completed. [Backup restore](/Users/rabah/projects/anygym-codex-build/src/db/backup.ts:41) explicitly filters unfinished runs, and backup code was excluded from this job.
- **Active gym:** [unit proofs](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tf1-active-gym.test.ts:1); [redo answers](/Users/rabah/projects/anygym-codex-build/src/db/intake.ts:203) and resumed Focus drafts now use the active gym. **Incomplete:** an older full-questionnaire draft can still contain stale gym answers.

The changed files cover the plan registry and list, intake and progression logic, and their proof and existing tests. `npx vitest run` passed **6,729 tests**; `npm run build` passed. Focused phone runs passed **13**, **73**, and **3** tests. The larger intake run passed **379**, skipped **28**, and had three instances of an obsolete beginner assertion; that assertion was updated and all three retests passed. A broader phone request stopped at the helper’s 20-minute limit, so all requested screen coverage remains unverified.