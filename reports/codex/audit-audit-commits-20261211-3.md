# Codex audit audit-commits-20261211-3 (Dec 11 06:25, read only, from s4-run)

1. **MAJOR — STILL OPEN — commit `e1514072`, [src/lib/import/importPlan.ts:283](/Users/rabah/projects/anygym-codex-build2/src/lib/import/importPlan.ts:283).** A legacy hash can be assigned to the wrong session. For example, an old import saved exercise A at session index 0. A later file puts exercise B first, with the same plan exercise and sets, and moves A to index 1. B matches A’s old hash and is skipped; A gets imported again. The result loses B and duplicates A. When a legacy hash matches more than one possible session, ask the user which session was already imported instead of assigning it to the first one. Add a re-import test with the new entry before the old one.

2. **MAJOR — STILL OPEN — commit `24ff9199`, [src/db/equipment.ts:45](/Users/rabah/projects/anygym-codex-build2/src/db/equipment.ts:45).** The first cable station’s answer becomes the assumed answer for every other cable station. For example, entering a 10 lb stack step for one station makes an unanswered 5 lb station use 10 lb without asking, so its selector and suggested increments can be wrong. SPEC 5.3 calls for a first-use answer per machine. Keep existing shared answers available for older data, but do not seed a shared answer from a new station; ask for each unanswered station. Add a test with two stations having different steps.

3. **MINOR — STILL OPEN — files over 400 lines.** CLAUDE.md requires splitting a file over 400 lines when it is next touched. These commits touched files that remain over the limit:

   - `857beb4e`: [tests/intake-3.3.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:401) — 1,163 lines.
   - `d16fad31`: [tests/layout-m19d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:401) — 449 lines.
   - `7afdea93`: [tests/verify-3.8.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.8.spec.ts:401) — 566 lines.
   - `5246aaba`: [tests/verify-3.9.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.9.spec.ts:401) — 407 lines.
   - `d16fad31`: [tests/verify-4.2.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:401) — 435 lines.

   Split each into focused test files while preserving its coverage.