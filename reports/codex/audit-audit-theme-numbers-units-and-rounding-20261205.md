# Codex audit audit-theme-numbers-units-and-rounding-20261205 (Dec 05 15:28, read only, from s4-run)

1. **MINOR — STILL OPEN — Switching bodyweight units changes the saved measurement.** [AboutSteps.tsx:89](/Users/rabah/projects/anygym-codex-build2/src/screens/intake/AboutSteps.tsx:89)

   During intake, enter **155 lb**, switch to kilograms, then switch back without moving the ruler. The app converts and snaps the value each time, leaving **155.5 lb** saved.

   **Fix and test:** Keep the original measurement as the saved value when only the display unit changes. Use the snapped conversion for display until the user moves the ruler. Add an intake test for 155 lb → kg → lb that checks the saved value remains 155 lb.

   **Existing tests:** [intake-3.3.test.ts:215](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/intake-3.3.test.ts:215) covers individual conversions; [line 249](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/intake-3.3.test.ts:249) covers individual unit flips, but neither covers this round trip.

2. **MINOR — STILL OPEN — Switching height units can substantially change the saved height.** [AboutSteps.tsx:123](/Users/rabah/projects/anygym-codex-build2/src/screens/intake/AboutSteps.tsx:123)

   During intake, enter **7 ft 11 in** and switch to centimeters. That is approximately **241 cm**, but the app clamps and saves it as **230 cm**. The feet-and-inches picker accepts the original height.

   **Fix and test:** Make both pickers cover equivalent physical ranges, or preserve the original measurement when its conversion falls outside the other picker’s range. Add a UI test for 7 ft 11 in and a height below the centimeter picker’s minimum.

   **Existing tests:** [intake-3.3.test.ts:221](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/intake-3.3.test.ts:221) covers conversion helpers, but not the picker’s clamp.

These findings are based on source review and were listed in older reports, outside the requested three-day exclusion. I did not run tests or change files.