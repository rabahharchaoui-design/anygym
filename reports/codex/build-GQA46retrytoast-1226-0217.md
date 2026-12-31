STATUS: HANDLED by Claude Dec 30 10:42 PM: REVIEW PASSED by a tester, merge-ready, not merged: still needed on s4-run, merges clean, proof test passes. Waits for a Grok review pass.
# Codex backup build of PLAN item GQA46retrytoast
Branch: codex-build-GQA46retrytoast-1226-0217 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA46retrytoast-1226-0217
Changes:  2 files changed, 39 insertions(+), 1 deletion(-)
Vitest (whole suite in Codex's copy): Test Files  684 passed | 1 skipped (685);Tests  7191 passed | 94 expected fail | 2 skipped (7287);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 9008 tests: 8 failed, 1203 skipped, 7797 passed (1.2h) (75 min) Rerun of the 8 failed: 7 passed on a second try (flaky), 1 fail again Of the 1: 1 fail the same way before this change (codex-build-GQA46retrytoast-1226-0217^ at 26ffabeb), 0 are NEW RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
The retry toast now dismisses immediately when tapped, before the existing retry runs. The change is in [useWorkoutToast.ts](/Users/rabah/projects/anygym-codex-build/src/screens/workout/useWorkoutToast.ts:18); it clears only the toast whose action was tapped.

The new [regression test](/Users/rabah/projects/anygym-codex-build/tests/codex-gqa46-toast-retry.spec.ts:4) reproduced the issue before the fix on all three phone profiles: after 1,000 ms, the expected toast count was 0 but the actual count was 1. After the fix, the phone run passed: 47 passed and 2 skipped across the new test, kill-recovery spec, and workout spec.

The requested toast-timeout and cross-context Vitest files passed all 9 tests, and `npm run build` passed. **Full-suite validation remains unfinished:** the first full Vitest run had timing failures; a two-worker rerun finished with one unrelated seeded-intake timeout. That case passed on its own in 17.33 seconds, but the full suite did not pass as a whole. A separate full suite was also running on the machine.

GitHub was unreachable, so I could not read issue #46 through `gh`; I used the issue details in your request. The two changes are uncommitted on the requested branch.