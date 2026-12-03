STATUS: HANDLED Dec 2: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. Up next treats a failed profile or history read as empty, so a saved knee preference is ignored (src/screens/workout/UpNext.tsx:32-43); 2 it.fails with comments.
# Codex tests job tfa-audit-audit-theme-empty-and-error-states-970175 on codex-build-tfa-audit-audit-theme-empty-and-error-states-970175-1201-2229 ( 1 file changed, 46 insertions(+))

The audit has one MAJOR finding. I added [codex-tfa-up-next-read-errors.test.ts](/Users/rabah/projects/anygym-codex-build2/src/screens/workout/__tests__/codex-tfa-up-next-read-errors.test.ts) with two named expected failures:

- **Finding 1 — failed profile read:** Up next generates suggestions as if the preference list were empty. The failure was `expected [ ... ] to be null`; the returned ideas included a walking lunge despite the saved knee preference.
- **Finding 1 — failed training-history read:** Up next generates suggestions as if history were empty. The failure was `expected [ ... ] to be null`.

I ran both tests before marking them `it.fails`, then reran `npx vitest run`: **2 expected failures**. The tests cover suppression of suggestions after each read error; they do not yet verify a retry control or recovery after retry.

The requested audit was absent from this checkout, so I read the exact file from the local main repository. No files were committed.
## Checks

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  22:31:22
   Duration  259ms (import 48%, transform 48%, tests 3%, worker 1%)

