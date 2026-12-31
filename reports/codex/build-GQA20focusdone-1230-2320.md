STATUS: HANDLED by Claude Dec 31 2:41 PM: NOT MERGED. Diff read: the empty focus sheet's grey Done becomes Cancel or Clear <area>. That replaces the issue 20 behaviour already shipped (Done waits and says why), so it is a look and rule change: the owner's yes first. Its suite did not finish, no verify PASS, no Grok review. After the beta.
# Codex backup build of PLAN item GQA20focusdone
Branch: codex-build-GQA20focusdone-1230-2320 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA20focusdone-1230-2320
Changes:  5 files changed, 87 insertions(+), 30 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  15 failed | 736 passed | 1 skipped (752);Tests  27 failed | 8144 passed | 96 expected fail | 2 skipped (8269);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: STOPPED at the 3 hour ceiling ([3062/10234] done) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA20focusdone-1230-2320.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA20focusdone-1230-2320.txt.pw1)

## Codex notes
The focus sheet change is in place, but **verification is unfinished** and the build is not ready for handover.

The button now says **Cancel** when the area started empty, **Clear arms** (or the corresponding area) when saved picks have been removed, and **Done** when a pick remains. The change is in [FocusPartsSheet.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/intake/FocusPartsSheet.tsx:39), with the new wording in [copy.ts](/Users/rabah/projects/anygym-codex-build/src/screens/intake/copy.ts:20).

The new regression is [codex-gqa20-focus-done.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-gqa20-focus-done.spec.ts:1). Before the fix, it reproduced the issue: the empty Arms sheet’s Done-button count was **expected 0, received 1**. I also updated [focus-done-20.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/focus-done-20.spec.ts:1) and the empty-sheet expectation in [verify-3.6f.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/verify-3.6f.spec.ts:581).

`npm run build` passed, and the bundle check reported 392.1 KB gzip against the 400 KB limit. The broad phone run stopped at the helper’s 20-minute limit with failures and timeouts; subsequent requests returned incomplete result files. The full Vitest reruns did not complete and recorded failures in long-running seeded-plan tests. Those checks need a clean pass, including the corrected regression test, before handover.

GitHub was unreachable, so I could not read issue #20 directly. No commit or push was made.