STATUS: HANDLED by Claude Dec 30 10:42 PM: REVIEW PASSED by a tester, merge-ready, not merged: still needed on s4-run, merges clean, proof test passes, no stored shape change. Waits for a Grok review pass.
# Codex backup build of PLAN item GQA47timedwarm
Branch: codex-build-GQA47timedwarm-1226-0141 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA47timedwarm-1226-0141
Changes:  3 files changed, 39 insertions(+), 2 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  683 passed | 1 skipped (684);Tests  7163 passed | 94 expected fail | 2 skipped (7259);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 9005 tests: 32 failed, 1203 skipped, 7770 passed (1.4h) (86 min) Rerun of the 32 failed: 30 passed on a second try (flaky), 2 fail again Of the 2: 2 fail the same way before this change (codex-build-GQA47timedwarm-1226-0141^ at 96a09339), 0 are NEW RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
Timed warm-ups now retain their known zero-weight timed load, so they can be logged with measured seconds without a weight picker. They remain warm-ups and do not advance progress. The fix is in [setTable.ts](/Users/rabah/projects/anygym-codex-build/src/lib/setTable.ts:223).

The regression test in [timedWarmup-47.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/timedWarmup-47.test.ts:1) failed before the fix with `expected 'Pick a weight' to be null` and passes afterward. The phone spec is [timed-warmup-47.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/timed-warmup-47.spec.ts:1).

- Focused Vitest checks: **42 passed**.
- Requested phone checks, including existing timed and weighted warm-up coverage: **30 passed**.
- `npm run build`: **passed**.
- Full Vitest suite: **not clean**. The two-worker run had 7,161 passing tests and two timeouts in unchanged plan-generation tests. Both files passed in isolation; a subsequent serial full run timed out on one of them again and was stopped.

`gh issue view 47` could not reach GitHub, so the issue details in your request were used. The changes remain uncommitted; nothing was pushed or merged.