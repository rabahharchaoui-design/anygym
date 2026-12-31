STATUS: HANDLED by Claude Dec 31 2:41 PM: NOT MERGED. Test only, no app change (issue 19 no longer reproduces on s4-run). Its suite did not finish (3 hour ceiling under load), so no verify PASS. The one test file can be taken after the beta once it passes on a quiet machine.
# Codex backup build of PLAN item GQA19easyknees
Branch: codex-build-GQA19easyknees-1231-0018 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA19easyknees-1231-0018
Changes:  1 file changed, 27 insertions(+)
Vitest (whole suite in Codex's copy): Test Files  15 failed | 737 passed | 1 skipped (753);Tests  17 failed | 8154 passed | 96 expected fail | 2 skipped (8269);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: STOPPED at the 3 hour ceiling ([3033/10220] done) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA19easyknees-1231-0018.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA19easyknees-1231-0018.txt.pw1)

## Codex notes
Issue #19 **no longer reproduces** on the checked-out `s4-run` commit. The new regression test passed immediately, so there was no pre-fix failure message and I made no application-code change.

The only changed file is [codex-gqa19-easy-knees.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-gqa19-easy-knees.test.ts:1). The existing knee filter at [upNext.ts](/Users/rabah/projects/anygym-codex-build/src/lib/upNext.ts:38) excludes the catalog’s two free-weight barbell squats, `Barbell_Squat` and `Front_Barbell_Squat`. Leg press remains eligible, as do hip-dominant deadlifts. The existing rule also allows box squats.

Verification is **not fully green**:

- New regression: 3 passed. Build: passed.
- Phone runner: `tests/knees-19.spec.ts` returned no failures.
- Full Vitest: 8,157 passed, 13 timed out, and one performance assertion failed.
- Targeted `easyOn` run: 1,037 passed; three existing focus tests timed out. Those same three timed out when rerun alone. Another full-suite lock was present during these runs.

GitHub was unreachable, so `gh issue view 19` could not retrieve the issue; I used the details supplied in the request. The change is uncommitted, and the failed full-suite verification remains unfinished.