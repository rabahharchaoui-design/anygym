# Codex audit audit-theme-empty-and-error-states-20261130 (Nov 30 01:35, read only, from s4-run)

1. **MAJOR — STILL OPEN: A failed plan preview leaves a blank screen.**  
   [QuickScreen.tsx:261](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/QuickScreen.tsx:261)  
   **Reproduce:** From Today, open the plan preview while one of its database reads fails. The read sets `failed`, but the preview loading branch returns first and `previewDone` never becomes true. The screen stays blank, with no error or back button.  
   **Fix and test:** Handle `failed` before the preview loading branch. Show an explanation, Back, and a retry that reruns the reads. Add a test that injects a failed preview read, verifies those controls, then restores the read and opens the preview successfully. Existing Quick tests cover normal flows; I found no test for this failure path.

2. **MINOR — STILL OPEN: Gym read failures look like an empty list or endless loading.**  
   [GymsScreen.tsx:89](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/GymsScreen.tsx:89), [GymDetail.tsx:92](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/GymDetail.tsx:92), [GymEquipment.tsx:45](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/GymEquipment.tsx:45)  
   **Reproduce:** Open Settings → Gyms with a failing live database read: the saved gym list appears empty. Open a gym or its equipment with the read failing: a skeleton remains indefinitely. None offers a retry.  
   **Fix and test:** Render `LoadError` with each failed read’s `retry`, retaining any last good data. Also handle the gym detail’s failed usage and count reads so Delete does not silently stay disabled. Add failure-and-retry tests for all three screens. [verify-3.9.spec.ts:39](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.9.spec.ts:39) covers the normal gym flow; [verify-1.7f.spec.ts:152](/Users/rabah/projects/anygym-codex-build2/tests/verify-1.7f.spec.ts:152) covers this error pattern for History, not these gym screens.

3. **MINOR — STILL OPEN: A failed run read can claim there are no routes.**  
   [RunRecords.tsx:35](/Users/rabah/projects/anygym-codex-build2/src/screens/history/RunRecords.tsx:35)  
   **Reproduce:** With saved runs present, make the initial run read fail, open Run records and select Heatmap. The error is shown, but the screen also says “No routes yet” because the failed read is treated as an empty route collection.  
   **Fix and test:** Render records and the heatmap empty state only after a successful read, or from retained last-good data. Add a test that fails the initial read, selects Heatmap, asserts “No routes yet” is absent, then retries and sees the saved route. [verify-4.6.spec.ts:123](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.6.spec.ts:123) covers the populated heatmap, not a failed read.

This was a read-only source review. I did not run the tests or inject the failures in a browser; the counterexamples follow the current code paths.