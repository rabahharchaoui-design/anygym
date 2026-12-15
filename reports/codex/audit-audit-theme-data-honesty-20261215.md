# Codex audit audit-theme-data-honesty-20261215 (Dec 15 00:21, read only, from s4-run)

1. **MINOR — STILL OPEN — [src/db/finishEarned.ts:51](/Users/rabah/projects/anygym-codex-build2/src/db/finishEarned.ts:51).** Past workouts get their city from the gym’s **current** city, so editing a gym rewrites the location used for past facts. For example, finish a workout at a gym entered as Tokyo, change that gym’s city to Osaka, then finish a workout there. The earlier Tokyo workout is treated as an Osaka workout, so the finish screen can omit the first-visit stamp for Osaka.

   **Fix and test:** Save the gym’s city on each session when the workout starts or finishes, and use that snapshot for city facts. Treat older sessions without a snapshot as unknown rather than assuming the current gym city. Add a test for Tokyo → edit gym to Osaka → finish another workout. Existing [finishEarned-m18a.test.ts:154](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/finishEarned-m18a.test.ts:154) covers repeated workouts in an unchanged city, not an edited gym.

2. **MINOR — STILL OPEN — [src/lib/badges/rules.ts:25](/Users/rabah/projects/anygym-codex-build2/src/lib/badges/rules.ts:25).** City comparisons ignore surrounding spaces but are case-sensitive. Finish a workout at a gym entered as `Tokyo`, then one at another gym entered as `tokyo`: the finish screen can claim the second workout is in a new city.

   **Fix and test:** Compare trimmed, case-normalized city names while retaining the entered spelling for display. Add a test with `Tokyo` followed by `tokyo`, including a prior run with the differently capitalized city. Existing [badges-m18a.test.ts:79](/Users/rabah/projects/anygym-codex-build2/src/lib/badges/__tests__/badges-m18a.test.ts:79) covers matching names, whitespace, and prior runs, but not capitalization.

These findings are based on source and test inspection. I did not run the app or tests, so I did not reproduce them on a device. No files were changed.