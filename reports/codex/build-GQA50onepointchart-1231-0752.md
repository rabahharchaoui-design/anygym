STATUS: HANDLED by Claude Dec 31 2:41 PM: NOT MERGED YET. Diff read: small and sound (one eligible workout now says 'One workout for this metric. Log another to see a trend.' instead of wrongly saying the sets have no weight). Its suite did not finish, so no verify PASS; it also needs a Grok review pass and the owner's yes as a Codex build. Candidate for the first deploy after the beta; rerun its suite on a quiet machine.
# Codex backup build of PLAN item GQA50onepointchart
Branch: codex-build-GQA50onepointchart-1231-0752 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA50onepointchart-1231-0752
Changes:  4 files changed, 101 insertions(+), 2 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  18 failed | 748 passed | 1 skipped (767);Tests  30 failed | 8422 passed | 94 expected fail | 2 skipped (8548);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: STOPPED at the 3 hour ceiling ([3685/10541] done) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA50onepointchart-1231-0752.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA50onepointchart-1231-0752.txt.pw1)

## Codex notes
Fixed the chart wording for a metric with exactly one eligible workout. It now says another workout is needed to see a trend; zero-point messages and chart values remain unchanged.

- Fix: [LiftCharts.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/history/lift/LiftCharts.tsx:34) and [liftWords.ts](/Users/rabah/projects/anygym-codex-build/src/screens/history/lift/liftWords.ts:42).
- Tests: [one-point-50.test.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/history/lift/__tests__/one-point-50.test.tsx) and [history-one-point-50.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/history-one-point-50.spec.ts).

The proof test first reproduced the bug: it found points of 45 and 360, but the rendered rows said the sets had no weight. The focused Vitest tests passed, the phone helper listed no failures for the requested specs, and the build passed.

**Full-suite verification remains unfinished.** Two Vitest runs encountered unrelated slow-test failures under concurrent machine load and were stopped before completion. The affected cases exceeded their configured time limits, but a complete passing suite has not been established. No changes were committed or pushed.