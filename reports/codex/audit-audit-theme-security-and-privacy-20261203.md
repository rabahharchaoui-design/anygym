# Codex audit audit-theme-security-and-privacy-20261203 (Dec 03 15:31, read only, from s4-run)

1. **MAJOR — STILL OPEN — Replacing data leaves old GPS routes on the phone.** [src/db/backup.ts:162](/Users/rabah/projects/anygym-codex-build2/src/db/backup.ts:162), [src/db/runDiag.ts:13](/Users/rabah/projects/anygym-codex-build2/src/db/runDiag.ts:13)

   Record a run, then restore a backup that does not contain it using **Replace everything**. The screen says this deletes what is on the phone, but the run’s raw GPS fixes remain in the separate `anygym-diag` database.

   **Fix:** Clear the old run diagnostics as part of Replace, and handle a deletion failure before telling the user the restore succeeded. Add a test that records diagnostic coordinates, replaces with a backup without that run, and verifies that neither database retains them.

   **Existing tests:** [runDiag-4.4d.test.ts:45](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/runDiag-4.4d.test.ts:45) confirms diagnostics are separate from backups; it does not check their removal on Replace.

2. **MINOR — STILL OPEN — The Run tab uses location before a run starts.** [src/screens/run/RunStart.tsx:52](/Users/rabah/projects/anygym-codex-build2/src/screens/run/RunStart.tsx:52), [src/hooks/useGeo.ts:79](/Users/rabah/projects/anygym-codex-build2/src/hooks/useGeo.ts:79)

   Grant location permission, finish a run, then open the Run tab without starting another. The app starts a high-accuracy location watch on arrival. This conflicts with SPEC §0’s promise that location is used only while a run is active, although §12.1 also calls for a map of the user’s location on the start screen.

   **Fix:** Resolve that specification conflict. To honor §0, start location watching only when the run becomes active and use an unlocated start map. Add a test that opens and leaves the Run tab with permission granted and verifies that no location watch starts until the run starts.

   **Existing tests:** [verify-4.2.spec.ts:244](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:244) covers the start-screen GPS display and currently expects location before Start.

This was a read-only source review; I did not run the app or tests.