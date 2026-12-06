STATUS: HANDLED Dec 6: reviewed and typechecked by Claude, APPROVED and merged into s4-run (tests only). test.fail spec reproduced (15 min budget session started with 2 exercises over 17 min); tsc 0, merge clean, no sleeps; the asserted rule (do not start unresolved) is the audit's, not literal SPEC text.
# Codex tests job tfa-audit-audit-commits-20261205-6-989122 on codex-build-tfa-audit-audit-commits-20261205-6-989122-1206-0022 ( 1 file changed, 27 insertions(+))

Added [codex-tfa-builder-budget-change.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-builder-budget-change.spec.ts) as a named expected failure.

- **Finding 1 — search loses builder selections:** No new test. The unmerged branch `codex-build-tfa-audit-audit-commits-20261205-1-861162-1206-0012` already has `tests/codex-tfa-builder-search.spec.ts` covering the kept exercise, searched exercise, and duration. I did not rerun that existing branch test, so I cannot report its current failure message.
- **Finding 2 — shortening the time:** The new test builds an over-budget selection, changes 45 minutes to 15, and checks that it cannot start without resolution. With the expected-failure marker temporarily removed, all seven phone profiles failed at the intended assertion: **“do not start the over-budget selection without resolving it” — expected 0 active sessions, received 1.** The saved session had a 15-minute budget and retained the selections.

The final marked test reported **7 passed** through the phone runner, meaning all seven produced the expected failure. No unit tests were added, and nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-builder-budget-change.spec.ts
  7 passed (1.3m)

Failures (first lines of each):
