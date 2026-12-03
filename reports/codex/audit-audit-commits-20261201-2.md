# Codex audit audit-commits-20261201-2 (Dec 01 04:17, read only, from s4-run)

1. **MINOR — STILL OPEN — commit `49d04031`, [tests/codex-week-voice-save.spec.ts:47](/Users/rabah/projects/anygym-codex-build2/tests/codex-week-voice-save.spec.ts:47).** The test checks for duplicate voice downloads immediately after reopening Run. The downloads are scheduled asynchronously, so a regression that starts a second download shortly after that assertion can pass. Wait for the scheduled work to run, then assert that the request count remains unchanged; a controlled idle callback or a bounded observation period would make the check effective.

2. **MINOR — STILL OPEN — files touched above the 400-line limit.** CLAUDE.md requires a file over 400 lines to be split when next touched. These commits left the following files over that limit:

   - `4204fb4b`, [tests/edge.spec.ts:129](/Users/rabah/projects/anygym-codex-build2/tests/edge.spec.ts:129): 425 lines.
   - `067104d2`, [tests/intake-3.3.spec.ts:1156](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:1156): 1,181 lines.
   - `42e521de`, [tests/verify-1.7i.spec.ts:295](/Users/rabah/projects/anygym-codex-build2/tests/verify-1.7i.spec.ts:295): 475 lines.
   - `4d822577`, [tests/verify-3.5d.spec.ts:44](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.5d.spec.ts:44): 500 lines.
   - `66e2ddbf`, [tests/verify-3.9.spec.ts:179](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.9.spec.ts:179): 408 lines.

   Split each into smaller test files by subject, preserving the existing test coverage and shared helpers.