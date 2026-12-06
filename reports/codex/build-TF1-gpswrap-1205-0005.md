STATUS: HANDLED Dec 6: reviewed by Claude (reports/codex/review-batch-1206.md), NOT merged yet; waits for Grok's review and, where noted, a fresh suite: ## TF1-weekdismiss-1206-1200 (4db46a76) [TOUCHES APP CODE] NEEDS FULL REVIEW
# Codex backup build of PLAN item TF1-gpswrap
Branch: codex-build-TF1-gpswrap-1205-0005 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-gpswrap-1205-0005
Changes:  4 files changed, 22 insertions(+), 6 deletions(-)
Vitest (whole suite in Codex's copy): could not run
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: ? tests:  (0 min) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-TF1-gpswrap-1205-0005.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-TF1-gpswrap-1205-0005.txt.pw1)

## Codex notes
- **TF1 GPS:** [codex-tfa-gpswrap.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/gps/__tests__/codex-tfa-gpswrap.test.ts) passes for crossings in both directions; [estimate.ts:68](/Users/rabah/projects/anygym-codex-build/src/lib/gps/estimate.ts:68) now wraps longitude differences and normalizes estimated positions.

The change also moves the existing longitude helper into [geo.ts](/Users/rabah/projects/anygym-codex-build/src/lib/gps/geo.ts:10) for reuse by [draw.ts](/Users/rabah/projects/anygym-codex-build/src/lib/gps/draw.ts). The proof test first reproduced the reported jump rejections.

The GPS suite and `npm run build` passed. The full Vitest run finished with **5,712 passing and two unrelated plan-generation timeouts**; both timed-out files passed when rerun alone. The phone helper twice returned an incomplete result with no pass count or error, so phone testing remains unverified. The change is uncommitted.