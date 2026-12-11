# Codex audit audit-commits-20261211-6 (Dec 11 12:03, read only, from s4-run)

1. **MAJOR — STILL OPEN — commit `24ff9199`, [src/db/equipment.ts:45](/Users/rabah/projects/anygym-codex-build2/src/db/equipment.ts:45).** The first cable stack answer is saved as the answer for every other cable exercise. For example, a user enters 10 lb increments for one station, then uses a different station with 5 lb increments: the app treats 10 lb as already confirmed and can show or save the wrong load. Ask for the step on first use of each physical station, and let the user select an already configured station when exercises share one. Add a test with two stations whose increments differ.

2. **MAJOR — STILL OPEN — commit `bf2f2545`, [src/screens/quick/useDeck.ts:210](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useDeck.ts:210).** If the user hides an exercise, taps Undo while the hide write is pending, and that write then fails, the failure notice’s retry saves the original hide despite the Undo. The exercise can then disappear from future workouts even though the user restored it. Serialize the hide and undo writes, or invalidate the pending hide and its retry when Undo is tapped. Add a test that delays and rejects the hide write after Undo.

3. **MINOR — STILL OPEN — commit `058844b0`, [src/components/load/PlateDiagram.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/components/load/PlateDiagram.module.css:401) and [src/screens/settings/Import.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/Import.module.css:401).** These touched files remain 542 and 541 lines respectively, exceeding CLAUDE.md’s 400-line limit. Split each by responsibility without changing behavior.

4. **MINOR — STILL OPEN — touched test files exceed 400 lines.** CLAUDE.md’s limit applies to files generally. Split these test files by behavior, retaining their assertions:

   - `ac8cc30f`: [tests/curate-3.5f.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/curate-3.5f.spec.ts:401), 566 lines.
   - `857beb4e`: [tests/intake-3.3.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:401), 1,163 lines.
   - `d16fad31`: [tests/layout-m19d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:401), 449 lines.
   - `792fc5de`: [tests/motion-3.5w.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/motion-3.5w.spec.ts:401), 657 lines.
   - `7afdea93`: [tests/verify-3.8.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.8.spec.ts:401), 566 lines.
   - `5246aaba`: [tests/verify-3.9.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.9.spec.ts:401), 407 lines.
   - `d16fad31`: [tests/verify-4.2.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:401), 435 lines.