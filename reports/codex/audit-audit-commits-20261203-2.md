# Codex audit audit-commits-20261203-2 (Dec 03 04:02, read only, from s4-run)

1. **MINOR — STILL OPEN — commit `dfc0c243`, [tests/m17d-dock.spec.ts:27](/Users/rabah/projects/anygym-codex-build2/tests/m17d-dock.spec.ts:27)**. The layout check passes if the Log set dock is missing: it returns an empty list, which the test treats as success. For example, removing the dock entirely would pass this check. Assert that the dock exists before measuring it. The overlap check at [line 50](/Users/rabah/projects/anygym-codex-build2/tests/m17d-dock.spec.ts:50) also skips text whose center is covered by the tip; compare the visible text rectangles with the tip without requiring the text to be the topmost element.

2. **MINOR — STILL OPEN — commits `6d01127b`, `60870327`, `e84be22f`, and `0d248529`**. These commits touched test files that remain over the 400-line limit in `CLAUDE.md`:

   - [tests/m17.spec.ts:397](/Users/rabah/projects/anygym-codex-build2/tests/m17.spec.ts:397): 449 lines.
   - [tests/picture-2.0d.spec.ts:656](/Users/rabah/projects/anygym-codex-build2/tests/picture-2.0d.spec.ts:656): 665 lines.
   - [tests/verify-1.7c.spec.ts:601](/Users/rabah/projects/anygym-codex-build2/tests/verify-1.7c.spec.ts:601): 722 lines.
   - [tests/verify-1.7e.spec.ts:24](/Users/rabah/projects/anygym-codex-build2/tests/verify-1.7e.spec.ts:24): 404 lines.

   Split each into smaller test files without changing the tests’ behavior.