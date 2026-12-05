STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-import
Branch: codex-build-TF1-import-1203-2154 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-import-1203-2154
Changes:  3 files changed, 82 insertions(+), 3 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  479 passed | 1 skipped (480);Tests  5707 passed | 123 expected fail | 2 skipped (5832);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6687 tests: 114 failed, 669 skipped, 5904 passed (1.5h) (88 min) Rerun of the 114 failed: 47 passed on a second try (flaky), 67 fail again Of the 67: 43 fail the same way before this change (codex-build-TF1-import-1203-2154^ at fa261d9d), 24 are NEW Of the 24 new: 10 also fail at least once in 5 runs before this change (flaky there too), 14 are NEW for real RESULT: FAIL (14 new Playwright failures) 
Tests: FAIL (14 new Playwright failures)
New failures:
  320 floor|tests/edge.spec.ts|edge cases @matrix › offline: log, reload offline, log again; every set saved once
  320 floor|tests/import-3.2.spec.ts|3.2 import: catalog mapping › match lines, honest unmapped names, change and keep as name, mapping written with every set @matrix
  320 floor|tests/plans.spec.ts|long names are fully readable: list title and exercise name wrap, the exercise view fits @matrix
  Pixel 7|tests/codex-week-plan-photo-retry.spec.ts|plan photos retry a failed download and keep the photos already saved @matrix
  Pixel 7|tests/edge.spec.ts|edge cases @matrix › double taps on Start, Done, Finish and Back up never duplicate anything
  iPhone 15|tests/edge.spec.ts|edge cases @matrix › double taps on Start, Done, Finish and Back up never duplicate anything
  iPhone 15|tests/verify-3.5d.spec.ts|check 2 and 3: last time by work set, finish counts work sets (3y)
  iPhone 15|tests/verify-3.5i.spec.ts|sw off › 1 deck: 20 careful first with notes, frames, washes, undo @matrix
  iPhone 17 Pro Max|tests/intake-3.3.spec.ts|a new user goes through the funnel in 18 taps (3.5u: three questions hidden), every screen fits, Looks good lands on Today @matrix
  iPhone 17 Pro Max|tests/quick-3.5a.spec.ts|round 2 › round 3 B2: swiping left shows each option once (one leg press), then No other option here and it stops
  iPhone 17 Pro Max|tests/verify-3.5h.spec.ts|deck: no layout shift while the demo loops, only top and next move, frame timing during a swipe
  iPhone 17 Pro Max|tests/verify-4.2.spec.ts|4.2 run start screen › the chosen type, goal and unit are still there after a reload
  iPhone 17 Pro Max|tests/verify-4.3.spec.ts|4.3 live run › hold to End: under a second cancels, a second ends; the summary equals the run row; updates wait for the end @matrix
  iPhone 17 Pro Max|tests/verify-4.4g.spec.ts|4.4g Back to the list never leaves the workout › a double tap on Back to the list (250 ms apart) stays on the list
Finished Dec 04 04:16, 217 min in all

## Codex notes
**TF1 import fix is implemented, but validation is unfinished.**

- TF1: [proof test](/Users/rabah/projects/anygym-codex-build3/src/db/__tests__/codex-tfa-import.test.ts:27); fix in [anygymImportV1.ts](/Users/rabah/projects/anygym-codex-build3/src/lib/import/anygymImportV1.ts:158) and [importPlan.ts](/Users/rabah/projects/anygym-codex-build3/src/lib/import/importPlan.ts:277). The proof first reproduced the loss of the second session; it now passes, including repeat import.

New hashes include the source entry, name and session note. Earlier hashes remain recognized. When an old hash matches multiple entries, it can identify only one, so the compatibility rule assigns it to the first in file order; old hashes cannot reveal which entry was actually saved if the first was skipped.

The targeted import tests and `npm run build` passed. The first full Vitest run had five unrelated timeouts and two proof-test setup failures; the proof-test issues were fixed and its three tests now pass. A reduced-worker full rerun reported further unrelated timeouts and was stopped. The phone runner twice returned a failure heading without test names or error details, so its result is inconclusive.

The three files above remain uncommitted. **This is not ready for handover:** the full suite and phone tests still need conclusive passing results.
## Fix round (Dec 04 10:50)
Codex made no changes. Left for Claude's review.
