# Codex audit audit-theme-numbers-units-and-rounding-20261201 (Dec 01 04:03, read only, from s4-run)

1. **MAJOR — STILL OPEN: An untimed auto-pause leg can make a split look fastest.** [splits.ts:11](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/splits.ts:11), [summary.ts:79](/Users/rabah/projects/anygym-codex-build2/src/lib/run/summary.ts:79)

   Run 988 m in 300 seconds, auto-pause, then resume with a 12 m leg whose time is unknown. The app records the kilometer split as 300 seconds and can mark it faster than a fully timed 301-second split. The time for the full kilometer is not known.

   **Fix:** Preserve an “untimed distance” flag for each split and exclude affected splits from the fastest-split comparison. Show their full split time as unavailable. Add a test with the two splits above.

   **Existing coverage:** [splits-pace.test.ts:185](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/__tests__/splits-pace.test.ts:185) covers an untimed resume leg and checks that pace excludes it; it currently expects the split to retain its partial time. [finish-4.6.test.ts:142](/Users/rabah/projects/anygym-codex-build2/src/lib/run/__tests__/finish-4.6.test.ts:142) excludes GPS-gap splits from “best,” but does not cover an auto-pause leg.

2. **MINOR — STILL OPEN: Switching bodyweight units changes the saved measurement.** [ruler.ts:49](/Users/rabah/projects/anygym-codex-build2/src/lib/intake/ruler.ts:49)

   During intake, enter **155 lb**, switch to kilograms, then switch back without touching the ruler. The conversion snaps to **70.5 kg**, then saves **155.5 lb**. The user changed only the display unit, but the recorded weight changed.

   **Fix:** Keep the original measurement as the canonical value when switching units; use the rounded conversion only for display until the user moves the ruler. Add an intake test for 155 lb → kg → lb that expects 155 lb to remain saved.

   **Existing coverage:** [intake-3.3.test.ts:215](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/intake-3.3.test.ts:215) checks one-way rounding, and [line 249](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/intake-3.3.test.ts:249) checks each conversion separately, not a round trip.

This was a read-only source review. I did not run tests, since the requested workspace must remain unchanged.