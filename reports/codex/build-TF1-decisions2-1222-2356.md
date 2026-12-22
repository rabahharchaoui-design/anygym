STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-decisions2
Branch: codex-build-TF1-decisions2-1222-2356 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-decisions2-1222-2356
Changes:  18 files changed, 217 insertions(+), 38 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  629 passed | 1 skipped (630);Tests  6767 passed | 96 expected fail | 2 skipped (6865);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8561 tests: 10 failed, 1059 skipped, 7492 passed (1.2h) (75 min) Rerun of the 10 failed: 7 passed on a second try (flaky), 3 fail again Of the 3: 1 fail the same way before this change (codex-build-TF1-decisions2-1222-2356^ at 7dda544b), 2 are NEW Of the 2 new: 1 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  iPhone 17 Pro Max|tests/verify-3.5v.spec.ts|verify core: decisions from before, byte compat export builder, double tap, offline, reload mid-flow
Finished Dec 23 02:51, 89 min in all

## Codex notes
Implemented decisions 8, 9 and 13 on the requested branch. The changes are uncommitted.

- **Saved plan:** [phone test](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-saved-generated-plan.spec.ts:8); [Plans list fix](/Users/rabah/projects/anygym-codex-build/src/screens/plans/PlansScreen.tsx:31); passed.
- **Beginner plan:** [unit test](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-tfa-beginner-plan.test.ts:11); [plan filter fix](/Users/rabah/projects/anygym-codex-build/src/lib/intake/planPick.ts:26); passed.
- **Active gym and place:** [unit tests](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tf1-redo-place.test.ts:10); [answer hydration fix](/Users/rabah/projects/anygym-codex-build/src/db/intake.ts:204); passed.
- **Stale redo draft:** [unit tests](/Users/rabah/projects/anygym-codex-build/src/lib/intake/__tests__/redoDraft.test.ts:31) and [phone test](/Users/rabah/projects/anygym-codex-build/tests/codex-tf1-redo-active-gym.spec.ts:1); [draft fix](/Users/rabah/projects/anygym-codex-build/src/lib/intake/redoDraft.ts:19); passed.

App changes cover the plan registry and list, intake plan selection, gym place storage, redo draft handling and intake screen. Tests were added or updated alongside those files. Older no-equipment gyms that did not record a place remain unspecified.

`npx vitest run` passed with 6,767 tests; `npm run build` passed. The phone reruns passed **2,520 tests**, with 254 skipped by the suite’s profile rules. The initial oversized phone request stopped at the helper’s limit and saw 404s while the build output was being rewritten; the affected cases passed on rerun.
## Fix round (Dec 23 02:54)
Codex made no changes. Left for Claude's review.
