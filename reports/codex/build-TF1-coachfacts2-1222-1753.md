STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-coachfacts2
Branch: codex-build-TF1-coachfacts2-1222-1753 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-coachfacts2-1222-1753
Changes:  6 files changed, 155 insertions(+), 32 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  628 passed | 1 skipped (629);Tests  6763 passed | 97 expected fail | 2 skipped (6862);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8557 tests: 11 failed, 1059 skipped, 7487 passed (1.2h) (72 min) Rerun of the 11 failed: 5 passed on a second try (flaky), 6 fail again Of the 6: 5 fail the same way before this change (codex-build-TF1-coachfacts2-1222-1753^ at 9009dff4), 1 are NEW Of the 1 new: 0 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  iPhone SE|tests/verify-3.5v.spec.ts|verify core: decisions from before, byte compat export builder, double tap, offline, reload mid-flow
Finished Dec 22 23:48, 81 min in all

## Codex notes
The six audit findings are fixed. Their proof tests first failed against the original code and now pass as normal tests in [coachFacts-honesty-tf1.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/coachFacts-honesty-tf1.test.ts:15).

- Bodyweight squat — [gear guard and plain fallback](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:6); **passed**.
- Second bodyweight lift called lighter — [revised angle notes](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:18); **passed**.
- Bodyweight glute bridge called heavy — [gear guard and plain fallback](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:12); **passed**.
- Handstand push-up called an overhead press, and band called a light weight — [lift naming](/Users/rabah/projects/anygym-codex-build/src/lib/upNext.ts:53) and [band wording](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:30); **passed**.
- Dips described as moving a weight — [ID exclusions](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:71); **passed**.
- Inverted row described as pulling a weight — [ID exclusion](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:65); **passed**.

Beyond the audit, the [sweep](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/coachFacts-honesty-sweep-tf1.test.ts) found load claims on band rear raises, bodyweight dips and back extensions, and Up next suggestions. It also found a leg press described as a squat and unnecessary squat references in lunge and leg-curl descriptions. Those notes were corrected.

The sweep covers the five requested gym kinds, generator movement ladders, and several note positions. Its named-lift checks cover squats, hinges, rows, deadlifts and overhead presses; they do **not** prove every possible lift name or workout arrangement.

Validation passed: **6,763 Vitest tests**, with 97 existing expected failures and 2 skipped; the production build; and **590 phone tests**, with 72 skipped. The first phone run encountered server errors; the replacement run passed after the build finished. The six changed files are the coach-fact data, two logic files, two unit-test files and the [phone spec](/Users/rabah/projects/anygym-codex-build/tests/codex-tf1-coachfacts2.spec.ts). Nothing was committed.
## Fix round (Dec 22 23:55)
Codex made no changes. Left for Claude's review.
