STATUS: HANDLED by Claude Dec 18: NOT MERGED YET. Verify PASS; app code (two History notes, one unused field), so it waits on a Grok review like the other five Codex TF1 builds. The sweep itself is incomplete by its own account.
# Codex backup build of PLAN item TF1-openbugs
Branch: codex-build-TF1-openbugs-1218-0503 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-openbugs-1218-0503
Changes:  8 files changed, 106 insertions(+), 11 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  610 passed | 1 skipped (611);Tests  6678 passed | 98 expected fail | 2 skipped (6778);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8424 tests: 16 failed, 1050 skipped, 7358 passed (1.3h) (76 min) Rerun of the 16 failed: 12 passed on a second try (flaky), 4 fail again Of the 4: 2 fail the same way before this change (codex-build-TF1-openbugs-1218-0503^ at 7d037f37), 2 are NEW Of the 2 new: 2 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
**The sweep is incomplete:** I made two History wording fixes and removed one unused field, but did not complete five fixes or verify every audit line to the requested standard. The working tree is uncommitted.

- Weighted-bodyweight Total lifted note: [liftWords.test.ts](/Users/rabah/projects/anygym-codex-build/src/screens/history/lift/__tests__/liftWords.test.ts) · [liftWords.ts:33](/Users/rabah/projects/anygym-codex-build/src/screens/history/lift/liftWords.ts:33) · passing.
- Dumbbell Most lifted record note: [liftRecords-note.test.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/history/lift/__tests__/liftRecords-note.test.tsx) · [LiftRecords.tsx:14](/Users/rabah/projects/anygym-codex-build/src/screens/history/lift/LiftRecords.tsx:14) · passing.
- Unused `LiftHistory.each` cleanup: [liftRecords-note.test.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/history/lift/__tests__/liftRecords-note.test.tsx) · [liftHistory.ts:88](/Users/rabah/projects/anygym-codex-build/src/lib/liftHistory.ts:88) · passing.

The baseline audit and failing-test messages are in [TF1-openbugs-1218.md](/Users/rabah/projects/anygym-codex-build/reports/codex/TF1-openbugs-1218.md). It records several entries as “not determined”; it is not a completed line-by-line verification. The Today estimate remains open and needs its displayed estimate, shortening sheet, and Start calculation reconciled. The trap-bar candidate remains unresolved: the current test and PLAN 7.2 require listing equipment only when the gym has it or has answered for it, and there is no trap-bar ownership identifier.

`npx vitest run` passed: 6,678 passed, 98 existing expected failures, and 2 skipped. `npm run build` passed. The History phone spec passed on rerun: 26 passed and 30 skipped. Its first run failed an existing iPhone SE chart-tap assertion; chart-tap code was explicitly outside this job, so I left it unchanged.