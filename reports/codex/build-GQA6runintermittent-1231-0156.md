STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item GQA6runintermittent
Branch: codex-build-GQA6runintermittent-1231-0156 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA6runintermittent-1231-0156
Changes:  5 files changed, 102 insertions(+), 2 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  765 passed | 1 skipped (766);Tests  8442 passed | 94 expected fail | 2 skipped (8538);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 10427 tests: 46 failed, 1363 skipped, 9018 passed (2.2h) (134 min) Rerun of the 46 failed: 37 passed on a second try (flaky), 9 fail again Of the 9: 7 fail the same way before this change (codex-build-GQA6runintermittent-1231-0156^ at 3dedea15), 2 are NEW Of the 2 new: 0 also fail at least once in 5 runs before this change (flaky there too), 2 are NEW for real RESULT: FAIL (2 new Playwright failures) 
Tests: FAIL (2 new Playwright failures)
New failures:
  iPhone 17 Pro Max|tests/navigation-m19b.spec.ts|M19b You's pages go back to "You": the word shows, the name says it @matrix
  iPhone SE|tests/verify-3.5a.spec.ts|3.5a verify › 5. frame timing p90 over swipe, springs and flings
Finished Dec 31 06:19, 162 min in all

## Codex notes
The voice retry is implemented, but **the job is not ready for handoff**: phone verification did not return usable results, and the full unit suite did not pass under the current machine load.

The change adds one retry for a voice-file 5xx inside the service worker at [voiceRetry.ts](/Users/rabah/projects/anygym-codex-build/src/lib/voiceRetry.ts:3), wired into [vite.config.ts](/Users/rabah/projects/anygym-codex-build/vite.config.ts:236). It leaves a failed retry for the existing later save attempt.

The new proof test, [voiceRetry-gqa6.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/voiceRetry-gqa6.test.ts:6), failed before the change with `expected ... plugins: [KEEP_RIGHT_KIND] ... to contain 'RETRY_VOICE'`. That proves the retry was absent; it does **not** reproduce the live console error. GitHub was unreachable, so I could not confirm whether the intermittent host 503 still occurs today.

Verification and remaining files:

- The focused voice and cache tests passed: **39 tests**. The production build passed.
- The full Vitest run reported several timeouts in unrelated plan tests while another full suite was running; I stopped the rerun after those failures.
- The phone helper returned an empty failure summary three times, including for the existing voice-save spec alone. The new phone spec, [codex-voice-retry-gqa6.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-voice-retry-gqa6.spec.ts:1), therefore remains unverified.
- [photoWarm-type.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/photoWarm-type.test.ts:65) was updated for the voice rule’s additional plugin.

The changes are uncommitted. The full suite and phone checks need successful reruns before this can be handed over as complete.
## Fix round (Dec 31 06:40)
Codex made no changes. Left for Claude's review.
