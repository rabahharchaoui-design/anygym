STATUS: HANDLED by Claude Dec 31 9:35 PM: NOT MERGED. Its suite did not finish, and that run is not a fair test: three suites ran at once from 2:37 PM because the one-at-a-time lock in my suite script was being broken (fixed Dec 31). It needs a fresh suite on a quiet machine, then review, a Grok pass and the owner's yes as a Codex build. After the beta.
# Codex backup build of PLAN item GQA54importracinggym
Branch: codex-build-GQA54importracinggym-1231-1051 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-GQA54importracinggym-1231-1051
Changes:  11 files changed, 60 insertions(+), 8 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  16 failed | 750 passed | 1 skipped (767);Tests  21 failed | 8428 passed | 94 expected fail | 2 skipped (8545);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: STOPPED at the 3 hour ceiling ([5154/10534] done) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA54importracinggym-1231-1051.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-GQA54importracinggym-1231-1051.txt.pw1)

## Codex notes
The import now checks that its gym exists inside the same write transaction that creates sessions, sets, and exercise settings: [importHistory.ts](/Users/rabah/projects/anygym-codex-build/src/db/importHistory.ts:54). If deletion commits first, the import fails and the existing review error path keeps the draft available for retry.

The regression test is [codex-gqa54-import-racing-gym.test.ts](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-gqa54-import-racing-gym.test.ts:26). Before the fix it failed with `promise resolved "{ …(3) }" instead of rejecting`, having written a session, set, and setting for the deleted gym. It now passes, including the reverse ordering. Nine existing test files were updated to create the gyms their imports reference.

Validation:

- Focused import suite: **77 passed**.
- Phone import specs: **49 passed**.
- `npm run build`: **passed**.
- Full Vitest suite: **not complete**. Multiple attempts hit time limits in unrelated compute-heavy planning tests; the single-worker attempt exceeded a test’s explicit 120-second limit and was stopped. The build is therefore **not ready for handoff** under the requested full-suite requirement.

GitHub was unreachable, so I used the supplied issue text. Changes remain uncommitted.