# Codex audit audit-theme-numbers-units-and-rounding-20261130b (Nov 30 22:27, read only, from s4-run)

1. **MINOR — STILL OPEN — [src/lib/load/format.ts:18](/Users/rabah/projects/anygym-codex-build2/src/lib/load/format.ts:18).** A valid custom dumbbell weight can be displayed as a different weight. In intake, enter a rack from **2.5 to 3.75 lb** in **0.625 lb** steps. The range is accepted, but the workout wheel displays the **3.125 lb** dumbbell as **3.1 lb**, while retaining 3.125 as the load.

   **Fix:** Preserve the exact entered rack weights when displaying them; reserve conversion rounding for values explicitly shown as approximate. Add a test that enters this range and checks the wheel and saved set show 3.125 lb. Existing [format tests](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/load.test.ts:406) cover exact weights to two decimal places and rounded conversions; [range tests](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/intake-round3-3.3.test.ts:149) cover input validation, but neither covers this case.

This was a read-only source audit. I did not run tests or change files.