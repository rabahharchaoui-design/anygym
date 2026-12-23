STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-coachfacts2
Branch: codex-build-TF1-coachfacts2-1223-0123 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-coachfacts2-1223-0123
Changes:  6 files changed, 155 insertions(+), 31 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  628 passed | 1 skipped (629);Tests  6765 passed | 97 expected fail | 2 skipped (6864);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8561 tests: 11 failed, 1059 skipped, 7491 passed (1.2h) (74 min) Rerun of the 11 failed: 8 passed on a second try (flaky), 3 fail again Of the 3: 1 fail the same way before this change (codex-build-TF1-coachfacts2-1223-0123^ at 7dda544b), 2 are NEW Of the 2 new: 0 also fail at least once in 5 runs before this change (flaky there too), 2 are NEW for real RESULT: FAIL (2 new Playwright failures) 
Tests: FAIL (2 new Playwright failures)
New failures:
  320 floor|tests/foundation-2.2e.spec.ts|PR badge in the workout and the finish lead line › beats the best: the row shows PR, a tie does not; Finish leads with it @matrix
  iPhone SE|tests/quick-motion-q6.spec.ts|Q6 Quick moments › 5: on Start the deck collapses and the first set is ready; a failed Start shows its message, deck at rest
Finished Dec 23 04:22, 89 min in all

## Codex notes
Fixed the six audit findings. Each proof is now a normal passing test in [coachFacts-honesty1222.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/coachFacts-honesty1222.test.ts).

- Squat: [proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/coachFacts-honesty1222.test.ts:16); added a gear guard in [coach-facts.json](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:6); passed.
- Second bodyweight leg lift: [proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/coachFacts-honesty1222.test.ts:19); removed the unsupported load comparison in [coach-facts.json](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:20); passed.
- Glute bridge: [proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/coachFacts-honesty1222.test.ts:22); added a gear guard in [coach-facts.json](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:12); passed.
- Handstand push-up and band raise: [proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/coachFacts-honesty1222.test.ts:25); corrected the lift name in [upNext.ts](/Users/rabah/projects/anygym-codex-build/src/lib/upNext.ts:53) and band wording in [coach-facts.json](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:30); passed.
- Dips: [proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/coachFacts-honesty1222.test.ts:32); made the description equipment-neutral in [coach-facts.json](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:71); passed.
- Inverted row: [proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/coachFacts-honesty1222.test.ts:35); excluded it from the weight-row description in [coach-facts.json](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:65); passed.

The sweep also found and corrected weight wording for band rear raises, dips, bodyweight back extensions, inverted rows and glute-ham raises; references to absent squats; and step-ups and chin-ups named as other lifts. The guarded first-note fallback is shared in [coachFacts.ts](/Users/rabah/projects/anygym-codex-build/src/lib/coachFacts.ts:210).

**Validation:** the clean full Vitest run passed 6,765 tests, with 97 existing expected failures and 2 skips; `npm run build` passed; and the phone runner passed 58 checks, including the new [Quick regression](/Users/rabah/projects/anygym-codex-build/tests/codex-coachfacts1222.spec.ts).

**Unfinished:** the new [sweep](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/coachFacts-load-sweep.test.ts) covers generator moves across the five requested gym kinds and several card, intake and Up next contexts, but it does **not** exercise every coach fact or recognize every possible way to name another lift. It therefore does not fully meet the requested exhaustive sweep. No commit was made.
## Fix round (Dec 23 04:27)
Codex made no changes. Left for Claude's review.
