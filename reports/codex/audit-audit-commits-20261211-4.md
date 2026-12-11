# Codex audit audit-commits-20261211-4 (Dec 11 08:02, read only, from s4-run)

1. **MAJOR — STILL OPEN — commit `24ff9199`, `src/db/equipment.ts:45`.** The first cable station’s answer becomes the default for every other cable exercise, and the selector treats that default as an answer. For example, after confirming 5 lb steps on one station, a different station with 10 lb steps opens with 5 lb pins and does not ask. A user can then save a weight the second machine cannot select. Keep the first-use answer specific to the machine; ask for the other station’s step before treating it as confirmed. Add a test with two cable stations with different steps.

2. **MAJOR — STILL OPEN — commit `52524525`, `src/screens/workout/exerciseLoad.ts:62`.** Cable settings are keyed by exercise, although the setting belongs to the physical machine. For example, a user corrects the cable curl step to 10 lb, then uses the same station for triceps pushdowns; that exercise can still show the old 5 lb step. Store the answer against a user-identifiable station and let exercises using that station share it. Add a test that changes a station’s step through one exercise and checks it through another.

3. **MAJOR — STILL OPEN — commit `5c7386cc`, `src/hooks/runEngine.ts:266`.** A timed-out restore can later clear a newer retry’s error or pending state, because this success path does not check `restoreGen`. For example, an old read returns “no run” after timing out while a retry is still checking a run started in another tab. Start becomes available and can replace the saved live snapshot. Ignore an obsolete read’s state updates, and keep Start blocked until the current retry completes. Add a test that resolves the old read after a retry has begun.

4. **MINOR — STILL OPEN — files over 400 lines.** CLAUDE.md requires splitting any file over 400 lines when it is next touched. These files were touched in the review period and remain over the limit:

   - Commit `058844b0`: `src/components/load/PlateDiagram.module.css:1` (542 lines) and `src/screens/settings/Import.module.css:1` (541 lines).
   - Commit `857beb4e`: `tests/intake-3.3.spec.ts:1` (1,163 lines).
   - Commit `d16fad31`: `tests/layout-m19d.spec.ts:1` (449 lines) and `tests/verify-4.2.spec.ts:1` (435 lines).
   - Commit `792fc5de`: `tests/motion-3.5w.spec.ts:1` (657 lines).
   - Commit `7afdea93`: `tests/verify-3.8.spec.ts:1` (566 lines).
   - Commit `5246aaba`: `tests/verify-3.9.spec.ts:1` (407 lines).

   Split each into smaller files by responsibility without changing behavior or dropping coverage.