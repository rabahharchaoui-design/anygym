STATUS: HANDLED by Claude Dec 12: MERGE AFTER FIXES, as a rebase: it conflicts with s4-run in four files; its builder Back part is superseded by Q4 (src/ui/backStep.ts) and the Dec 11 back trail; keep only the EdgeSwipe vertical-scroll changes (items 1 and 2), drop the ?builder= URL routing, prove pan-y on WebKit; see review-batch-1212.md
# Codex backup build of PLAN item TF1-backgestures
Branch: codex-build-TF1-backgestures-1206-2012 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-backgestures-1206-2012
Changes:  7 files changed, 86 insertions(+), 27 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  491 passed | 1 skipped (492);Tests  5787 passed | 123 expected fail | 2 skipped (5912);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6868 tests: 62 failed, 693 skipped, 6113 passed (1.3h) (79 min) Rerun of the 62 failed: 31 passed on a second try (flaky), 31 fail again Of the 31: 19 fail the same way before this change (codex-build-TF1-backgestures-1206-2012^ at e98ef0cf), 12 are NEW Of the 12 new: 6 also fail at least once in 5 runs before this change (flaky there too), 6 are NEW for real RESULT: FAIL (6 new Playwright failures) 
Tests: FAIL (6 new Playwright failures)
New failures:
  Galaxy compact|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  Pixel 7|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  Small Android|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  iPhone 15|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  iPhone 17 Pro Max|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  iPhone SE|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
Finished Dec 07 19:31, 138 min in all

## Codex notes
Implemented the three fixes, but **verification is unfinished**, so this is not a clean handoff.

- **Vertical gesture taps:** [proof test](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-edge-vertical.spec.ts); tracks vertical movement in [EdgeSwipe.tsx](/Users/rabah/projects/anygym-codex-build/src/ui/EdgeSwipe.tsx:68); focused phone test passed.
- **Edge scrolling:** [proof test](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-edge-vertical.spec.ts); uses `pan-y` in [EdgeSwipe.module.css](/Users/rabah/projects/anygym-codex-build/src/ui/EdgeSwipe.module.css:16) and places the strip in the scroller via [AppShell.tsx](/Users/rabah/projects/anygym-codex-build/src/components/AppShell.tsx:80); Android native-touch scroll test and iPhone edge tests passed.
- **Builder Back:** [proof test](/Users/rabah/projects/anygym-codex-build/tests/codex-tf1-builder-back.spec.ts); adds builder history steps in [QuickScreen.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/quick/QuickScreen.tsx:70), [BuilderScreen.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/quick/builder/BuilderScreen.tsx:27), and [AppShell.tsx](/Users/rabah/projects/anygym-codex-build/src/components/AppShell.tsx:84); all three Back-method proofs passed.

The expected-failure proofs reproduced the reported bugs before the fixes. The iPhone Back checks use the repository’s pointer-gesture tests; they do not verify a physical-device touch swipe.

`npm run build` passed. The clean phone regression run passed `edge.spec.ts` but had five other failures in intake and Quick curate tests; another Quick batch had one setup timeout. Focused retries returned empty summaries. The unit suite’s two-worker retry passed 5,784 tests but had three unrelated plan-generation timeouts, which persisted in single-worker retries. No commit was made.
## Fix round (Dec 12 00:38),  1 file changed, 6 insertions(+), 1 deletion(-)
- **Galaxy compact, Pixel 7, Small Android, iPhone 15, iPhone 17 Pro Max, and iPhone SE:** Fixed the workout title clipping by keeping the swipe strip within the workout stage. The scrolling-page strip retains its full height.
- The targeted phone matrix passed: **7 tests**. `npm run check` did not start because another run held its lock.
### Full suite after the fix
Vitest: Test Files  491 passed | 1 skipped (492);Tests  5787 passed | 123 expected fail | 2 skipped (5912);
Playwright: 6868 tests: 47 failed, 693 skipped, 6128 passed (1.2h) (75 min)
Rerun of the 47 failed: 29 passed on a second try (flaky), 18 fail again
Of the 18: 18 fail the same way before this change (e98ef0cf4333126067c1525009a1beb131545a3d at e98ef0cf), 0 are NEW
RESULT: PASS (no new failures)
Finished Dec 12 00:38, 98 min in all
