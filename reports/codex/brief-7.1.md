Codex brief for PLAN item 7.1, written Dec 16 05:32 at commit eeb04585. SPEC.md wins if they disagree; code may have moved since.

**PLAN 7.1 is a feature-completion and consistency pass across Today, History, exercise detail, and Finish.** Several pieces already exist; the largest gaps are editable Today sections, a History calendar, exercise-specific analytics, and the finish muscle map.

### 1. Applicable specification and acceptance checks

- **SPEC 8:** Today shows the active gym, next workout, Start, and week strip.
- History shows calendar dots and a list; a session opens its saved sets.
- Finish shows sets, total lifted, duration, PRs, and an AnyGym share image.
- **SPEC 21.1:** exercise detail offers How to, History, Charts, and Records.
- Charts cover best weight, estimated strength, and total lifted over time.
- Finish calls out new PRs and shows a muscles-worked body map.
- **SPEC 21.2:** Today sections can be reordered or hidden in edit mode.
- Default sections include the workout, weekly goal, coach, recent PR, and passport teaser.
- A new user gets useful, truthful content and a clear next action.
- A weekly muscle-load view should identify its period and use actual logged evidence.
- **SPEC 10 and PLAN M7:** interpret “Bevel style cards” as the *interaction pattern*.
- Keep Monolith: graphite, hairlines, square corners, existing tokens, and no copied Bevel assets.
- **SPEC 17–17.2:** streaks count goal-reaching **weeks**, never consecutive days.
- Count only finished, dated workouts with a working set for workout streaks.
- Weeks are Monday–Sunday in device local time; attribute a workout to its start.
- Preserve the existing celebration sequence, reduced-motion behavior, and private share-card contents.
- **SPEC 9.3:** imported workouts have no date; never place them on a calendar or dated chart.
- **SPEC 13, 23:** accessible labels, 48 pt targets under §13, 130% text, safe areas, no clipping, offline operation, and reduced motion.
- Preserve existing run rows, session details, Undo, and load-error/retry behavior.
- Acceptance: a user can edit and restore Today sections, browse dated history, inspect a lift, and finish/share a workout without losing existing functionality.

### 2. Files and implementation

- [src/screens/TodayScreen.tsx](/Users/rabah/projects/anygym/src/screens/TodayScreen.tsx): extract the reorderable content; preserve its existing conditional Start, Resume, recovery, gym, and error flows.
- [src/screens/today/DayCard.tsx](/Users/rabah/projects/anygym/src/screens/today/DayCard.tsx), [WeekGoal.tsx](/Users/rabah/projects/anygym/src/screens/today/WeekGoal.tsx), and [CoachCard.tsx](/Users/rabah/projects/anygym/src/screens/today/CoachCard.tsx): reuse their existing rendering and callbacks.
- Create `src/screens/today/TodaySections.tsx` and `TodayEdit.tsx`: render section IDs in saved order and provide accessible reorder/hide controls.
- Offer move-up/down buttons as well as drag handles; persist only a completed edit.
- Keep active-workout Resume, Start access, gym checks, errors, and Undo reachable regardless of customization.
- Create `src/lib/todayLayout.ts`: default IDs, validation, reconciliation, and pure move/hide operations.
- Create `src/db/todayLayout.ts` and `src/hooks/useTodayLayout.ts`: persist and load layout with explicit failure feedback.
- Add Recent PR and Passport teaser sections using existing record and city data; show honest empty states when evidence is absent.
- [src/screens/HistoryScreen.tsx](/Users/rabah/projects/anygym/src/screens/HistoryScreen.tsx): add a month calendar above the existing combined workout/run feed.
- Create `src/screens/history/HistoryCalendar.tsx` and `src/lib/historyCalendar.ts`: month navigation, local-day grouping, accessible day labels, and dots derived from eligible dated activity.
- [src/screens/history/HistoryDetail.tsx](/Users/rabah/projects/anygym/src/screens/history/HistoryDetail.tsx): retain `finishedDetail()` and add a route into each identified exercise’s detail.
- [src/components/exercise/ExerciseInfo.tsx](/Users/rabah/projects/anygym/src/components/exercise/ExerciseInfo.tsx): extend the existing How to experience with the three additional tabs; pass a stable exercise ID from callers.
- Create `src/screens/history/ExerciseHistory.tsx` and small tab panels; use a shared presentation component if exercise detail must also open outside the workout.
- [src/App.tsx](/Users/rabah/projects/anygym/src/App.tsx): add an explicit exercise-detail route before or alongside session routes.
- Create `src/db/exerciseHistory.ts` and `src/hooks/useExerciseHistory.ts`: read all relevant finished sets and expose loading, retry, and empty states.
- Create `src/lib/exerciseHistory.ts` and `src/lib/exerciseCharts.ts`: group sessions and derive chart points and record summaries.
- Reuse [src/db/history.ts](/Users/rabah/projects/anygym/src/db/history.ts) `historyKeyFor()`, `gymOfSet()`, `legacyBars()`, and relevant reads; avoid a second lift-identity rule.
- Reuse [src/lib/records.ts](/Users/rabah/projects/anygym/src/lib/records.ts) `recordSets()` and existing load helpers; put weight calculations only in `src/lib/load/`.
- [src/screens/workout/finish/FinishScreen.tsx](/Users/rabah/projects/anygym/src/screens/workout/finish/FinishScreen.tsx): add a lazy-loaded muscle section without changing Finish writes or sequence timing.
- Create `src/screens/workout/finish/FinishMuscles.tsx` and a pure muscle aggregation helper.
- Reuse [src/components/muscles/MuscleMap.tsx](/Users/rabah/projects/anygym/src/components/muscles/MuscleMap.tsx) `MusclePair()` and [src/lib/muscles.ts](/Users/rabah/projects/anygym/src/lib/muscles.ts) `mergeMuscleMaps()`.
- [src/screens/workout/finish/PrRows.tsx](/Users/rabah/projects/anygym/src/screens/workout/finish/PrRows.tsx): retain the existing one-row-per-lift celebration and shared record rule.
- [src/screens/workout/finish/shareCard.ts](/Users/rabah/projects/anygym/src/screens/workout/finish/shareCard.ts): retain `drawShareCard()` and `shareCardFile()`; verify the existing 1080 × 1350 share output.
- Use existing `Sheet`, `Button`, motion, color, and chart primitives where available; add no duplicate design system.
- Split touched files over 400 lines without behavior changes, as required by `CLAUDE.md`; update `src/MAP.md` if adding a folder.

### 3. Data model and migration

- Current Dexie schema is version **13** in [src/db/schema.ts](/Users/rabah/projects/anygym/src/db/schema.ts).
- Calendar, charts, records, and muscle maps should be derived from existing sessions, sets, and catalog data.
- Recommend an optional, validated Today-layout field on the existing backed-up `Profile` in [src/db/types.ts](/Users/rabah/projects/anygym/src/db/types.ts).
- An optional unindexed field needs no Dexie version bump; missing data resolves to the default layout.
- Inspect and update backup validation and merge/replace handling if necessary; test old backups and restored layouts.
- Do not store layout in `db.kv` if it should travel with backups: that table is explicitly excluded.
- Reconcile unknown, duplicate, missing, and newly introduced section IDs deterministically.
- If product decides layout is device-only instead, document that choice before using `kv` or local storage.

### 4. Difficult cases and handling

- **Streak dots:** label activity dots as activity; do not imply a daily streak. Reuse weekly streak rules for any streak claim.
- **Calendar dates:** use local calendar boundaries, including DST and month/year changes; exclude imported and future/invalid dates.
- **Runs:** preserve their History entries; decide explicitly whether their dots use a distinct accessible label.
- **Exercise identity:** separate machine and Smith histories by gym; distinguish free bars, load kinds, and unresolved legacy bars.
- **Incomplete data:** show undated imports in History, but omit them from time-series points; never invent dates or muscle mappings.
- **Set eligibility:** exclude warmups and uncertain values from PRs; distinguish “worked” from recovery’s three-set “trained” threshold.
- **Mixed units and load types:** normalize through `src/lib/load/`; do not combine incomparable machine or bar histories into a misleading trend.
- **Charts:** show single-point and no-data states; do not draw interpolated estimates across incompatible or unknown values.
- **Finish:** aggregate only actually logged, confidently mapped sets; label workout versus weekly maps accurately.
- **Edit mode:** hiding sections must not strand an active workout, hide errors, or block restoring hidden sections.
- **Failures:** keep the last good display where existing reads do so; do not convert a failed read into “no history.”
- **Scale:** avoid repeated full-history reads per calendar cell or per chart point; exercise history already has a two-year regression fixture.

### 5. Tests

- Vitest `todayLayout`: defaults, reorder, hide/restore, duplicate/unknown IDs, new IDs, and malformed saved data.
- Dexie/backup tests: old profile and backup load unchanged; layout survives reload, export, restore, and appropriate merge behavior.
- Vitest calendar: local midnight, Monday boundary, DST, multiple sessions per day, imports, invalid/future dates, and month navigation.
- Vitest exercise history: chronological grouping, all logged sets, empty history, imports, and finished-only filtering.
- Vitest records/charts: warmups, uncertain sets, equal records, zero/large loads, kg/lb, and separated gym/Smith/free-bar histories.
- Vitest muscles: actual logged sets, missing catalog matches, warmups/uncertain sets, primary and secondary mapping, and empty result.
- Extend finish tests: PR rows and share remain correct; muscle section does not alter saved awards, Undo, or reduced-motion behavior.
- Playwright Today: reorder, hide, reload, restore, keyboard controls, failed save, and active-workout access.
- Playwright History: navigate months, open a session and exercise tabs, verify dated dots and undated imports, then back-navigation.
- Playwright Finish: log a workout, verify PR and truthful muscle map, share fallback, Done, and Undo.
- Run these on existing **iPhone SE** and **iPhone 17 Pro Max** WebKit projects; check 130% text, safe areas, target sizes, and horizontal overflow.
- Also run the repository’s required broader device matrix, relevant existing regression suites, `npm run check`, and build/CI checks.

### 6. Risks and decisions for the builder

- [PLAN.md:116](/Users/rabah/projects/anygym/PLAN.md:116) says 7.1 is a consistency pass after M7, while [PLAN.md:141](/Users/rabah/projects/anygym/PLAN.md:141) still names substantial missing features. Confirm scope with G if those instructions are intended to limit functionality.
- SPEC 21.1 asks for trophy-style PR badges; M18’s shipped `PrRows` uses Monolith rows. Preserve M18 unless G requests a visual change.
- SPEC 21.2 says workout and weekly muscle views in different places; agree on labels and inclusion rules before presenting intensity as a fact.
- The requested estimated-strength formula and chart grouping are unspecified. Reuse a proven existing estimate if suitable; otherwise obtain a product decision before claiming precision.
- `TodayScreen.tsx` is already large and coordinates several safety-critical flows; extraction and regression coverage are necessary.
- `ExerciseInfo` currently receives a name and resolved info, not a stable ID; adding tabs requires tracing every caller and preserving unmatched exercises.
- `7.1` is **not currently in `.codex-lane`**; the eventual builder must follow the lane and branch ownership rules. This brief made no edits or test runs.