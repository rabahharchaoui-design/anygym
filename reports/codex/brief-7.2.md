Codex brief for PLAN item 7.2, written Dec 17 00:48 at commit 84ec5720. SPEC.md wins if they disagree; code may have moved since.

## Implementation brief: PLAN 7.2

**Scope:** [PLAN.md:142](/Users/rabah/projects/anygym/PLAN.md:142) calls for complete Settings, including equipment weights, the gym pill, music, plate colors, and run settings. Much of this exists; the main confirmed gap is an editor for saved gym equipment weights.

### Specification and acceptance checks

1. [SPEC §8, screen 7](/Users/rabah/projects/anygym/SPEC.md:223): You exposes profile, gyms, units, plate colors, muscle-map body, rest defaults, backup, restore, import, About and credits.
2. `#/settings` remains valid; existing name, photo, coach, privacy, backup and import flows continue to work.
3. [SPEC §§3 and 19](/Users/rabah/projects/anygym/SPEC.md:36): gyms have independent units and equipment.
4. The gym pill is on Today and the workout header; switching offers the existing equipment check and workout swap preview where applicable.
5. The Run tab has no gym pill; a run has no gym.
6. [SPEC §5.3](/Users/rabah/projects/anygym/SPEC.md:93): Settings → Gyms → Equipment weights can edit bar weights and machine answers for the selected gym.
7. Olympic and women’s bars have editable standard defaults; EZ, trap, Smith and variable machine resistance remain unknown until answered.
8. Plate-loaded machines offer “plates only” or an entered starting resistance; stacks offer their increment.
9. Gym plate inventory and collars are editable; plate math continues to equal the drawing exactly.
10. Plate colors are per gym; the stated defaults are black for lb and color coded for kg. See conflict below.
11. [SPEC §§12.3–12.4](/Users/rabah/projects/anygym/SPEC.md:294): run settings expose auto pause, voice on/off and split frequency; auto pause defaults on.
12. [SPEC §§8 and 12.1](/Users/rabah/projects/anygym/SPEC.md:223): music controls appear in the workout and above Run Start, without login or an API. See link conflict below.
13. [SPEC §§0 and 13](/Users/rabah/projects/anygym/SPEC.md:7): offline after first load, no invented weights, clear save errors, 48 pt targets, no clipping at 130% text, reduced motion and zero console errors.
14. The requested SE and 17 Pro Max checks are a minimum; §13.4 also requires the complete device matrix.

### Files and implementation

15. [src/screens/settings/GymDetail.tsx](/Users/rabah/projects/anygym/src/screens/settings/GymDetail.tsx): add a distinct “Equipment weights” row for **this** gym.
16. Keep the existing Equipment picker route and its `useEquipmentEdit` behavior; equipment presence and weights are different jobs.
17. Create `src/screens/settings/GymWeights.tsx`: load `gymId`, show its unit, bars, inventory, collars and known machine answers.
18. Label unanswered values “Not set”; never infer a brand-specific bar or starting resistance.
19. Provide a way to select applicable machines before first use, as well as edit existing answers; use stable machine IDs.
20. Reuse [src/components/load/EquipmentWeightSheet.tsx](/Users/rabah/projects/anygym/src/components/load/EquipmentWeightSheet.tsx), `promptFor` and `entryFor` for machine prompts.
21. Reuse the machine mapping in `machineIdFor` in [src/screens/workout/exerciseLoad.ts](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62); extract shared pure identification only if Settings needs it.
22. Avoid guessing that two similarly named machines share an answer; preserve `sharedKey` cable behavior.
23. Add the route in [src/App.tsx](/Users/rabah/projects/anygym/src/App.tsx:100) and lazy export in `src/screens/lazyScreens.tsx`.
24. Use existing `TopBar`, `BackButton`, `Sheet`, `Switch`, `Segmented`, `Button`, and `Toast`; extend existing settings CSS with tokens.
25. [src/db/equipment.ts](/Users/rabah/projects/anygym/src/db/equipment.ts:29): reuse `setEquipmentWeight`, `setMachineHorns` and `setPlateColors`.
26. Add focused transactional helpers there, or split by job if needed, for standard bar weights, inventory and collars.
27. For a standard-bar change, call `preserveLegacyBars` inside the same transaction before changing the gym.
28. Validate positive stack increments with `validStackStep`; validate known plates, finite nonnegative bar/base values and collar choices.
29. Pass the unit in which a weight was entered and reject a stale unit, as `UnitChangedError` already does.
30. [src/screens/settings/GymUnitSettings.tsx](/Users/rabah/projects/anygym/src/screens/settings/GymUnitSettings.tsx): retain the active-gym color control and existing unit-change Undo.
31. Add a selected-gym color control to the weights page if needed to make editing an inactive gym unambiguous; reuse `setPlateColors`.
32. [src/screens/SettingsScreen.tsx](/Users/rabah/projects/anygym/src/screens/SettingsScreen.tsx): add a clear route or entry to full run settings and a rest-default control.
33. Extract reusable run-settings controls from [src/screens/run/RunSheets.tsx](/Users/rabah/projects/anygym/src/screens/run/RunSheets.tsx:52), keeping the existing sheet and voice preview.
34. [src/db/runSetup.ts](/Users/rabah/projects/anygym/src/db/runSetup.ts): add an atomic partial-update operation for the existing setup row.
35. Use that operation from `useRunSetup` and [src/hooks/useRunVoice.ts](/Users/rabah/projects/anygym/src/hooks/useRunVoice.ts) so separate controls cannot overwrite each other.
36. Surface read and save failures with retry or rollback; `useRunVoice` currently silently ignores failed writes.
37. [src/lib/plans.ts](/Users/rabah/projects/anygym/src/lib/plans.ts:226) and [src/screens/workout/useWorkout.ts](/Users/rabah/projects/anygym/src/screens/workout/useWorkout.ts:323): integrate the rest default without presenting it as a plan instruction.
38. Preserve exercise-specific rest and off settings, explicitly stated plan rests, warm-up/finisher behavior and coach rules; resolve precedence below before coding.
39. Audit [src/components/gym/GymSheet.tsx](/Users/rabah/projects/anygym/src/components/gym/GymSheet.tsx), `useGymSwitch`, `MusicLinks`, `DayList` and `RunStart`; reuse them, rather than add parallel controls.
40. Update [src/MAP.md](/Users/rabah/projects/anygym/src/MAP.md) only if adding a folder; keep new files near 300 lines and split touched files over 400 lines.

### Data and migration

41. Existing `Gym` already stores `bars`, `equipmentWeights`, `plateInventory`, `collars`, `plateColors` and optional machine-side answers.
42. Existing run preferences are in the `RUN_SETUP_KEY` row of Dexie `kv`; distance unit is on `Profile`.
43. Add an optional, validated profile rest-default field if that is the chosen scope; absence must preserve current behavior.
44. These unindexed additions need no Dexie version bump; [src/db/schema.ts](/Users/rabah/projects/anygym/src/db/schema.ts:157) is currently version 13.
45. Include any new preference in backup validation and round-trip behavior, including older backups without it.
46. If implementation requires a new table or index, add a new additive version—never edit an existing schema version.
47. For any actual migration, open a populated v13 database and verify every gym, session and set survives.

### Edge cases and conflicts

48. **History:** changing equipment affects future entries; old sets retain their recorded load, bar, collars and machine sides.
49. **Unknown versus zero:** “not answered” is distinct from explicit plates-only zero; never turn an unanswered machine into zero.
50. **Unit change while editing:** clear stale input and reject the write; do not store a pound value as kilograms.
51. **Unit switch:** `setGymUnit` resets unit-dependent equipment values and offers Undo; explain that effect and retain the existing receipt behavior.
52. **Concurrent writes:** run setup currently has read/modify/write paths and whole-row saves; serialize or transact patches so rapid cross-screen edits survive.
53. **Active run:** retain `runEngine.setAutoPause` behavior and restored snapshots; do not reset or interrupt a workout or run when changing defaults.
54. **Cable stations:** changing one station must not silently overwrite the shared default or other station-specific answers.
55. **Missing gym, storage failure, fast double taps:** do not claim success; disable duplicate saves, report failure and allow retry.
56. **Empty inventory and invalid inputs:** reject invalid increments and malformed values without inventing a load or making saved sets uneditable.
57. **Plate default conflict:** SPEC says new kg gyms default to color; `defaultPlateColors` deliberately returns black for both units under PLAN M17.
58. SPEC is stated as authoritative, but flag the Monolith decision to G/Claude before changing this established behavior; retain existing gyms’ choices.
59. **Music conflict:** SPEC names `spotify://` and `music://` with silent failure; [src/lib/music.ts](/Users/rabah/projects/anygym/src/lib/music.ts) intentionally uses HTTPS universal links and website fallback.
60. Confirm the intended iOS behavior with G/Claude; a browser cannot reliably detect installed apps or guarantee silent custom-scheme failure.
61. **Rest precedence is underspecified:** current coach comments say user choice → stated plan → coach → fallback.
62. Decide where a new global default sits relative to plan and coach with G/Claude; do not silently override per-exercise choices.
63. PLAN 7.1 is unfinished and may change nearby screens; coordinate against its eventual branch to avoid reverting its work.
64. Preserve restore’s existing active-workout/run guard, and do not expand 7.2 into the broader offline or performance work in 7.3.

### Tests

65. **Vitest — equipment writes:** each bar, plates-only, starting resistance, stack step, inventory, collars and color persists only to the selected gym.
66. Assert invalid numbers, zero stack steps, unknown plates, missing gyms and stale units fail without partial writes.
67. Assert legacy bar history remains equivalent after edits and unit switches; newer set snapshots remain unchanged.
68. Assert station-specific and shared cable answers retain their existing resolution rules.
69. **Vitest — run settings:** defaults and sanitization work; rapid independent auto-pause, voice and frequency updates preserve all fields.
70. Inject failed reads/writes and verify error/retry behavior; test old setup rows and backup round trips.
71. **Vitest — rest:** test the agreed precedence, no stored default, timer off, explicit plan rest and the 90-second fallback.
72. **Vitest — migration if needed:** upgrade a frozen populated v13 fixture and compare all historical sets and other records.
73. **Playwright — iPhone SE and 17 Pro Max, WebKit:** open You → Gyms → a non-active gym → Equipment weights; edit, reload and verify only that gym changed.
74. Log against the edited equipment and verify the displayed load matches its plates and base; verify old history remains stable.
75. Switch gym from Today and during a workout; assert check/preview and remaining-exercise handling; assert no gym pill on Run.
76. Change plate color and units, verify per-gym persistence and unit Undo; exercise an open editor during a unit change.
77. Change run auto pause, voice and split frequency from You and Run; reload and verify both surfaces agree.
78. Verify workout and Run music links and their accessible names; real installed-app handoff requires an iPhone hand test.
79. Exercise offline reload, failed save, empty gym and rapid taps; assert no false saved state or console errors.
80. At both requested sizes and 130% text, inspect screenshots, scrolling, 48 pt targets, safe areas and absence of horizontal overflow.
81. Run the full §13.4 matrix as required, plus focused existing gym, run, backup, weight and navigation regressions.

No files were edited. The required `npm run status` was attempted; its log write was blocked by the read-only filesystem, though it returned the current status.