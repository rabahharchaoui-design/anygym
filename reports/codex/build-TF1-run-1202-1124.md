STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-run
Branch: codex-build-TF1-run-1202-1124 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-run-1202-1124
Changes:  16 files changed, 307 insertions(+), 41 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  470 passed | 1 skipped (471);Tests  5655 passed | 126 expected fail | 2 skipped (5783);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6603 tests: 42 failed, 623 skipped, 5938 passed (1.1h) (67 min) Rerun of the 42 failed: 14 passed on a second try (flaky), 28 fail again Of the 28: 24 fail the same way before this change (codex-build-TF1-run-1202-1124^ at 3d27384f), 4 are NEW Of the 4 new: 3 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  iPhone 17 Pro Max|tests/verify-1.7e.spec.ts|V1b quick workout 7 taps
Finished Dec 02 14:56, 107 min in all

## Codex notes
**Not ready for handoff.** The five proof tests pass, and the build and full Vitest suite pass. The broader phone suite still has failures outside this job’s scope, and the auto-pause safeguard has a timing-data limitation.

- **Setup Retry:** [proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-read-errors.spec.ts) passed; retry handling is in [useRunSetup.ts](/Users/rabah/projects/anygym-codex-build/src/hooks/useRunSetup.ts:18) and [RunStart.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/run/RunStart.tsx:205).
- **Restore and Discard:** [unit proof](/Users/rabah/projects/anygym-codex-build/src/hooks/__tests__/codex-tfa-run-safety.test.ts) and [phone proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-run-discard.spec.ts) passed; the guard and retry are in [runEngine.ts](/Users/rabah/projects/anygym-codex-build/src/hooks/runEngine.ts:287), with error display in [RunSummary.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/run/RunSummary.tsx:90) and wiring in [RunScreen.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/run/RunScreen.tsx:28).
- **Auto-pause efforts:** [proof](/Users/rabah/projects/anygym-codex-build/src/lib/run/__tests__/codex-tfa-auto-pause-efforts.test.ts) passed; [efforts.ts](/Users/rabah/projects/anygym-codex-build/src/lib/run/efforts.ts:131), [records.ts](/Users/rabah/projects/anygym-codex-build/src/lib/run/records.ts:56), and [ghost.ts](/Users/rabah/projects/anygym-codex-build/src/lib/run/ghost.ts:24) withhold comparisons when the stored totals reveal uncertain timing. **Unfinished:** aggregate totals cannot always locate a pause, so another counted interval could mask it.
- **Between-sample effort:** [proof](/Users/rabah/projects/anygym-codex-build/src/lib/run/__tests__/codex-tfa-uneven-record.test.ts) passed; [efforts.ts](/Users/rabah/projects/anygym-codex-build/src/lib/run/efforts.ts:99) checks interpolated starts and ends.
- **Assistive hold activation:** [phone proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-run-accessibility.spec.ts) passed; [useHold.ts](/Users/rabah/projects/anygym-codex-build/src/hooks/useHold.ts:57) and [HoldButton.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/run/HoldButton.tsx:44) offer a cancellable confirmation.

`npm run build` passed. The final single-worker Vitest run passed **5,655 tests**, with 126 existing expected failures and two skipped. The phone reruns confirmed two remaining blockers: [the History test](/Users/rabah/projects/anygym-codex-build/tests/monolith-m15.spec.ts:145) expects “Go to Today” where the untouched screen says “Start workout,” and [the countdown test](/Users/rabah/projects/anygym-codex-build/tests/verify-4.4a.spec.ts:176) intermittently fails while setting its clock. I left those areas untouched as required.

No commit was made. Git checkout of the proof files was blocked by the read-only Git index, so their exact contents were copied from the specified branches with `git show`.
## Fix round (Dec 02 18:00)
Codex made no changes. Left for Claude's review.
