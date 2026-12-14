STATUS: HANDLED by Claude Dec 15: REJECTED as a duplicate: its two tests pin the same two import bugs as the 20261213-8 build merged today
# Codex tests job tfa-audit-audit-commits-20261214-0-466174 on codex-build-tfa-audit-audit-commits-20261214-0-466174-1215-0005 ( 2 files changed, 72 insertions(+))

Added two expected-failure unit tests for the report’s MAJOR findings:

1. [Prior-version set note change](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-prior-note-change.test.ts:10): simulates a workout saved with the old note-sensitive hash, then reimports it with an edited note. The assertion fails because a second session and set with the note “Controlled” are written.

2. [Skipped legacy collision](/Users/rabah/projects/anygym-codex-build2/src/lib/import/__tests__/codex-tfa-skipped-legacy-collision.test.ts:7): skips one of two sessions sharing an old hash and checks that the other is held for review. The assertion fails because it receives `already: true` instead of `already: false, held: true`.

`npx vitest run` reports **2 expected failures** across the two files. I also ran the assertions without the expected-failure markers to read and confirm those failure messages, then restored the markers. No phone tests were needed, and no commit was made.
## Checks

 Test Files  2 passed (2)
      Tests  2 expected fail (2)
   Start at  00:08:58
   Duration  246ms (transform 38%, import 34%, tests 26%, worker 2%)

