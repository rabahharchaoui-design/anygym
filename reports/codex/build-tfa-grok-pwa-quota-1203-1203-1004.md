STATUS: HANDLED Dec 3: reviewed and typechecked by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. Start and plan-day Start have no saveFreeingRoom (workoutStart.ts:28,65); two it.fails.each cases with SPEC and audit comment above; vitest 2 expected fail, tsc clean.
# Codex tests job tfa-grok-pwa-quota-1203 on codex-build-tfa-grok-pwa-quota-1203-1203-1004 ( 1 file changed, 42 insertions(+))

Added [codex-tfa-start-quota.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-start-quota.test.ts), with two named expected failures:

- **Start on Today:** fails with `QuotaExceededError: Synthetic phone storage full`.
- **Start a plan day:** fails with the same error. Both tests expect the photo cache to be freed and the session saved on retry.

**Finish and backup restore no longer reproduce the reported failure on this checkout.** Temporary checks simulated the same quota condition: Finish, restore replace, and restore merge each freed the photo cache and succeeded on retry. No tests were retained for those findings.

`npx vitest run src/db/__tests__/codex-tfa-start-quota.test.ts` passed with **2 expected failures**. No phone tests were needed, and no app code was changed or committed.

The requested report `reports/grok/audit-1203-0652-pwa.md` was absent from this checkout; I used the finding described in the request and the available open-bugs report.
## Checks

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  10:06:11
   Duration  218ms (transform 55%, import 35%, tests 9%, worker 1%)

