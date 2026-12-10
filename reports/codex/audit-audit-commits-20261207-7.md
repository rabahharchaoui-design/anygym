# Codex audit audit-commits-20261207-7 (Dec 10 18:03, read only, from s4-run)

1. **MINOR — STILL OPEN — `fc019cc0`, [tests/four-bugs-m19a.spec.ts:423](/Users/rabah/projects/anygym-codex-build2/tests/four-bugs-m19a.spec.ts:423).** The reduced-motion test passes if the digit selector finds no elements: an empty array produces `moving === 0`, and the separate text assertion can still read `52` from hidden text. A regression that removes the visible digits could therefore pass. Assert that exactly two digit elements exist before checking their motion, and check that their displayed positions correspond to `5` and `2`.

2. **MINOR — STILL OPEN — `69df5526`, [tests/four-bugs-m19a.spec.ts:234](/Users/rabah/projects/anygym-codex-build2/tests/four-bugs-m19a.spec.ts:234).** This addition brought the file to 414 lines; it is now 432. `CLAUDE.md` requires a file over 400 lines to be split when touched. Move the count-up and reduced-motion tests into a separate spec.

3. **MINOR — STILL OPEN — `db218c8e`, [tests/fixtures.ts:223](/Users/rabah/projects/anygym-codex-build2/tests/fixtures.ts:223).** This change left the fixture at 439 lines; it is now 455. Split the navigation-error tracking into a helper module, preserving the existing fixture behavior.

4. **MINOR — STILL OPEN — `78f79716`, [tests/verify-3.6f.spec.ts:324](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.6f.spec.ts:324) and [tests/verify-3.8b.spec.ts:503](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.8b.spec.ts:503).** Both files were touched while over the 400-line limit; they now have 900 and 650 lines. Split each into focused specs, retaining the existing tests and setup.

5. **MINOR — STILL OPEN — `9c99ec56`, [tests/verify-3.4.spec.ts:49](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.4.spec.ts:49) and [tests/verify-3.5a.spec.ts:309](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.5a.spec.ts:309).** Both files were touched while over the 400-line limit; they now have 530 and 591 lines. Split them into focused specs without dropping coverage.

6. **MINOR — STILL OPEN — `b3cc8357`, [tests/critic-1.7e.spec.ts:102](/Users/rabah/projects/anygym-codex-build2/tests/critic-1.7e.spec.ts:102) and [tests/workout.spec.ts:193](/Users/rabah/projects/anygym-codex-build2/tests/workout.spec.ts:193).** Both files were touched while over the 400-line limit; they now have 540 and 409 lines. Split the tests into smaller specs while keeping their assertions.

7. **MINOR — STILL OPEN — `22161abd`, [tests/verify-1.7j-t.spec.ts:409](/Users/rabah/projects/anygym-codex-build2/tests/verify-1.7j-t.spec.ts:409).** The file was touched while over the 400-line limit and remains at 412 lines. Move a related group of tests into a separate spec without changing their behavior.