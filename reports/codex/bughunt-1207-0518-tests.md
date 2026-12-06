I found four issues in completed features that remain open from earlier reports. The saving races are source-traced; I did not reproduce their timing on a device. The test audit below identifies four coverage weaknesses.

1. **MAJOR — STILL OPEN: Recovery can discard an unsaved correction.**  
   [setTable.ts:176](/Users/rabah/projects/anygym/src/lib/setTable.ts:176) only treats a different payload as a conflict when its revision equals the receipt’s revision. Two app contexts can allocate revisions independently: a receipt at revision 2 can cause a different, unsaved revision-1 weight or rep correction to be discarded during recovery.  
   **Fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts. Previously reported in [the December 6 saving audit](/Users/rabah/projects/anygym/reports/codex/bughunt-1206-0949-saving.md).

2. **MAJOR — STILL OPEN: A backup can omit a retained edit.**  
   [backup.ts:90](/Users/rabah/projects/anygym/src/db/backup.ts:90) reads held corrections before the database snapshot. If an edit fails and is retained between those reads, the backup can contain neither that correction nor its new value. Restoring it returns the older set.  
   **Fix:** Capture durable held corrections in the same snapshot transaction as sets, journals and receipts; coordinate fallback and memory capture with mutation registration under the session lock. Previously reported in [the December 6 weight audit](/Users/rabah/projects/anygym/reports/codex/bughunt-1206-2247-weights.md).

3. **MAJOR — STILL OPEN: Clearing a dumbbell range leaves the old weights available.**  
   [GymEquipment.tsx:55](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:55) ignores the `undefined` emitted when a range becomes invalid or is cleared. The saved range remains in place, so the workout picker can offer weights the user has removed.  
   **Fix:** Send `null` to `setGymEquipment` when the range is cleared or invalid, and keep the picker unavailable until a valid range is saved. Previously reported in [the December 6 weight audit](/Users/rabah/projects/anygym/reports/codex/bughunt-1206-2247-weights.md).

4. **MAJOR — STILL OPEN: Dumbbell ranges can be restored in the wrong unit.**  
   [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30) caches a range without its unit; [gymList.ts:63](/Users/rabah/projects/anygym/src/db/gymList.ts:63) accepts it against the current gym record. If another app context changes the gym from lb to kg while the equipment screen remains open, its cached 5–50 lb range can be restored as 5–50 kg.  
   **Fix:** Cache and submit the range with its unit, reject a unit mismatch inside the write transaction, and clear or revalidate the cache when the unit changes. Previously reported in [the December 6 weight audit](/Users/rabah/projects/anygym/reports/codex/bughunt-1206-2247-weights.md).

**Test blind spots**

1. **MAJOR — The recovery test asserts the unsafe revision rule.**  
   [fixes-1.7i.test.ts:223](/Users/rabah/projects/anygym/src/screens/workout/__tests__/fixes-1.7i.test.ts:223) supplies the same payload at every revision and asserts that an older revision is removed. It does not establish that the older payload was saved.  
   **Counterexample:** A committed receipt for 135 lb × 8 at revision 2 meets a draft for 145 lb × 8 at revision 1 from another context; the draft is lost.  
   **Add:** A `reconcileRows` test with those different fingerprints and revisions that asserts the 145 lb draft survives under a retryable identity. Retain a separate test proving a matching committed payload is consumed.

2. **MAJOR — Backup tests do not exercise a correction arriving during export.**  
   [backup.test.ts:184](/Users/rabah/projects/anygym/src/db/__tests__/backup.test.ts:184) prepares all drafts before calling export, so it cannot detect the gap between reading held edits and the snapshot.  
   **Counterexample:** Export reads held edits; a set correction then fails and is retained; export takes its table snapshot and returns the old set without the correction.  
   **Add:** A database integration test with a deterministic barrier after the held-edit read. Retain a failed correction before releasing the snapshot, export and restore, then assert the corrected value or its retryable correction survives.

3. **MINOR — Mocked subscription bypasses the database-to-screen path.**  
   [codex-cover-useActiveGym.test.ts:15](/Users/rabah/projects/anygym/src/db/__tests__/codex-cover-useActiveGym.test.ts:15) replaces `liveQuery`, never runs its query, and manually calls `observer.next`. It tests hook reactions but cannot catch a broken Dexie subscription or a query that reads the wrong active gym.  
   **Counterexample:** Switching the active gym in IndexedDB succeeds, but the real subscription fails to deliver the change; this unit test still passes.  
   **Add:** Mount a consumer with real React and Dexie against a test database, switch the active gym through the real database helper, and assert the displayed gym and equipment update without remounting. This supplements the existing UI gym-switch tests with a direct subscription check.

4. **MINOR — SPEC 13.3’s 90-second monkey coverage omits Run.**  
   [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25) enumerates Today, Plan-related screens, workout screens, History and You, but no Run screen.  
   **Counterexample:** Random swipes and taps leave the Run start screen behind a stuck sheet; the enumerated monkey tests never visit it.  
   **Add:** A 90-second seeded Run-start monkey case that checks the screen remains responsive and sheets can close. Add a separate live-run case with controlled geolocation and a saved run, asserting controls remain usable and no unintended duplicate run is created. Run both across the full device matrix.

This was a read-only review. I did not run Vitest or Playwright: their normal workflows produce build, test-result, or log files. The findings are therefore based on source and test inspection, not a fresh device reproduction or a complete execution of the suite.