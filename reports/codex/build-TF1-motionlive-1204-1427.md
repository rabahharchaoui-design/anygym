STATUS: HANDLED by Claude Dec 8: MERGE AFTER FIXES (CoachTips conflict, three waitForTimeout, needs a fresh suite) see review-batch-1208.md
# Codex backup build of PLAN item TF1-motionlive
Branch: codex-build-TF1-motionlive-1204-1427 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-motionlive-1204-1427
Changes:  6 files changed, 96 insertions(+), 9 deletions(-)
Vitest (whole suite in Codex's copy): could not run
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: ? tests:  (0 min) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-TF1-motionlive-1204-1427.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-TF1-motionlive-1204-1427.txt.pw1)

## Codex notes
Implemented the three fixes and their proof tests. **The change is not ready for handoff:** the required full test checks did not finish cleanly.

- Sheet swipe: [codex-tfa-sheet-swipe.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-sheet-swipe.spec.ts) — [Sheet.tsx:173](/Users/rabah/projects/anygym-codex-build/src/ui/Sheet.tsx:173) keeps the dismissal gesture while preventing sheet movement under Reduce Motion. Passed on three iPhone profiles.
- Toast motion: [codex-tfa-toast-motion.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-toast-motion.spec.ts) — [Toast.tsx:42](/Users/rabah/projects/anygym-codex-build/src/ui/Toast.tsx:42) reads the live preference. Passed on three iPhone profiles.
- Coach tips motion: [codex-tfa-coach-motion.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-coach-motion.spec.ts) — [CoachTips.tsx:26](/Users/rabah/projects/anygym-codex-build/src/screens/plans/CoachTips.tsx:26) reads the live preference. Passed on three iPhone profiles.

Each proof first failed for the reported reason, then passed after the fix. `npm run build` passed. Full Vitest runs had unrelated generated-plan timeouts. The broader phone run stopped at the helper’s 20-minute limit with failures in existing navigation, layout, and offline-resource checks; later attempts timed out starting the test server. **Android and the complete screen regression coverage remain unverified.**

The six changed files remain uncommitted.