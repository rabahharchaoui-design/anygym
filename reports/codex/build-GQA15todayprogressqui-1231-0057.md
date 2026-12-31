STATUS: HANDLED by Claude Dec 31 9:35 PM: NOT MERGED. Its suite did not finish, and that run is not a fair test: three suites ran at once from 2:37 PM because the one-at-a-time lock in my suite script was being broken (fixed Dec 31). It needs a fresh suite on a quiet machine, then review, a Grok pass and the owner's yes as a Codex build. After the beta.
# Codex backup build of PLAN item GQA15todayprogressqui
Branch: codex-build-GQA15todayprogressqui-1231-0057 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA15todayprogressqui-1231-0057
Changes:  3 files changed, 44 insertions(+), 1 deletion(-)
Vitest (whole suite in Codex's copy): Test Files  11 failed | 741 passed | 1 skipped (753);Tests  13 failed | 8159 passed | 96 expected fail | 2 skipped (8270);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: STOPPED at the 3 hour ceiling ([4766/10223] done) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA15todayprogressqui-1231-0057.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA15todayprogressqui-1231-0057.txt.pw1)

## Codex notes
The fix is implemented but **not ready for handoff**: full-suite verification did not pass.

The pre-fix phone test reproduced the issue on all three iPhone profiles. It failed with `expect(locator).toContainText(expected) failed` because the expected Quick resume card was absent. The fix at [TodayScreen.tsx:265](/Users/rabah/projects/anygym-codex-build/src/screens/TodayScreen.tsx:265) sends a Quick built from a plan day to the existing Quick-aware resume card.

Files added:

- [Phone regression test](/Users/rabah/projects/anygym-codex-build/tests/codex-gqa15-today-quick.spec.ts) — passed on three iPhone profiles after the fix, including reload and Resume.
- [Resume-card unit test](/Users/rabah/projects/anygym-codex-build/src/screens/today/__tests__/codex-gqa15-resume.test.tsx) — passed with the existing DayCard and workout-title tests.

The production build passed. Four related phone specs also passed: 153 passed, 64 skipped. The wider Today-related phone request was still pending when I stopped waiting.

Two full Vitest attempts encountered timeouts in unrelated focus-generator and run-clock tests under load; neither completed successfully. GitHub was unreachable, so I used the issue text supplied in the request. All changes remain uncommitted.