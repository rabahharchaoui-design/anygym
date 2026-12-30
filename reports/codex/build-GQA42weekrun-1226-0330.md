STATUS: HANDLED by Claude Dec 30 10:42 PM: REVIEW PASSED by a tester, merge-ready, not merged: still needed on s4-run, merges clean, proof test passes. Waits for a Grok review pass.
# Codex backup build of PLAN item GQA42weekrun
Branch: codex-build-GQA42weekrun-1226-0330 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA42weekrun-1226-0330
Changes:  2 files changed, 42 insertions(+), 1 deletion(-)
Vitest (whole suite in Codex's copy): Test Files  688 passed | 1 skipped (689);Tests  7240 passed | 94 expected fail | 2 skipped (7336);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 9054 tests: 35 failed, 1203 skipped, 3 did not run, 7813 passed (1.5h) (90 min) Rerun of the 35 failed: 26 passed on a second try (flaky), 9 fail again Of the 9: 8 fail the same way before this change (codex-build-GQA42weekrun-1226-0330^ at 66e9bf44), 1 are NEW Of the 1 new: 1 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
Fixed History to count and sort finished runs by their start time in [historyFeed.ts](/Users/rabah/projects/anygym-codex-build/src/screens/history/historyFeed.ts:15). Unfinished runs remain excluded.

The new [regression test](/Users/rabah/projects/anygym-codex-build/src/screens/history/__tests__/historyFeed-gqa42.test.ts) reproduced the bug before the fix: expected “This week: nothing yet,” received “This week: 1 run.” It now passes, including the ordering and control cases.

Verification:

- The new test and both requested existing History unit files passed: **12 tests**.
- Full Vitest retry passed: **7,240 passed**, 94 expected failures, 2 skipped.
- `npm run build` passed.
- The isolated `history-7.1.spec.ts` phone run passed: **30 passed, 33 skipped**.

The broader phone run is **not verified**: it hit the helper’s 20-minute limit, and overlapping runs produced an ambiguous report with server connection failures. The full phone suite still needs a clean run before handoff. GitHub was unreachable, so `gh issue view 42` could not load.

The two changed files remain uncommitted on the requested branch.