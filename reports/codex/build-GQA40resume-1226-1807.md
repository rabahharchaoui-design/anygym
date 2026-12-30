STATUS: HANDLED by Claude Dec 30 10:42 PM: NEEDS FIXES, not merged: the bug is still on s4-run, but with a plan missing for good the workout could not be finished (from reading the code). Block only while the registry has failed.
# Codex backup build of PLAN item GQA40resume
Branch: codex-build-GQA40resume-1226-1807 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA40resume-1226-1807
Changes:  2 files changed, 90 insertions(+), 2 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  14 failed | 673 passed | 1 skipped (688);Tests  16 failed | 7224 passed | 94 expected fail | 2 skipped (7336);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: ? tests:  (9 min) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA40resume-1226-1807.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA40resume-1226-1807.txt.pw1)

## Codex notes
Implemented the resume guard, but **this build is not ready for handover** because the full verification did not pass.

The proof test, [codex-gqa40-resume.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-gqa40-resume.spec.ts:47), reproduced the issue before the fix: on the iPhone profiles it expected **3 remaining sets** after reload and received **2**. It passed after the fix.

The change in [useWorkout.ts](/Users/rabah/projects/anygym-codex-build/src/screens/workout/useWorkout.ts:325) keeps a plan-backed session from becoming ready when its plan is missing. The existing load-error action retries the registry, and the existing readiness guard blocks Finish until the plan is available.

Verification:

- `npm run build` passed.
- The issue-specific phone test and existing registry retry spec passed.
- The full Vitest run finished with **7,239 passed and one timeout** in an unrelated generator test. That test passed in an isolated serial rerun.
- A broader phone run had a repeated failure in the existing coach effort test on Small Android and 320-wide Android: a second logged row did not appear after rapid checks. I left the protected set-saving flow untouched.
- The phone helper ran only the first 30 files of the broader request, so the remaining workout-screen coverage is unfinished.

The two changed files remain uncommitted; nothing was pushed or merged.