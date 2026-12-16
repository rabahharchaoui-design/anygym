Codex brief for PLAN item 5.3, written Dec 16 02:34 at commit d7c7cc58. SPEC.md wins if they disagree; code may have moved since.

## Implementation brief: PLAN 5.3

**Starting point:** [PLAN.md:132](/Users/rabah/projects/anygym/PLAN.md:132) calls for every SPEC 17 badge, unlock animations, and a trophy case. M18a–d already shipped much of that infrastructure. Extend it; do not build a second badge system.

### 1. Applicable SPEC and acceptance checks

- [SPEC.md:461](/Users/rabah/projects/anygym/SPEC.md:461), §17: award the listed workout, streak, city, hotel, time-of-day, running, Iron Week, Comeback, and Plate Master badges.
- The trophy case shows earned badges and locked badges with understandable earning instructions.
- A new unlock has a visible celebration: badge entrance, shine, confetti, and “Badge unlocked.”
- §17.1: only in-app finished workouts with at least one working set count; imported workouts and warm-up-only sessions do not.
- Weeks are local Monday–Sunday; the goal is the active plan’s days per week, otherwise three.
- Comeback requires 14 whole intervening calendar days without a counted workout.
- Early Bird starts 04:00–06:59; Night Owl starts 21:00–03:59; both require believable workout duration.
- Earned badges are stored once with their earning date and included in backups.
- §17.2: workout celebration plays once, supports tap-to-skip, and shows at most three new badges, one per tier family, plus overflow.
- §13.2–13.4: reduced motion uses a short fade; no clipping, horizontal scrolling, inaccessible controls, or console errors.
- §23.4: record the main flow on iPhone SE and 17 Pro Max; capture and inspect screenshots.
- §12.11: runs and their achievement data stay on the device and survive backup/restore.
- **Decision needed:** §17’s 5/25/100 workouts and 3/8/26-week streaks conflict with §17.1’s existing 10/50/100 and 3/7/30. Preserve shipped IDs and awards; get G’s ruling on whether both sets coexist before choosing thresholds or relabeling.

### 2. Files and implementation

- [src/lib/badges/catalog.ts](/Users/rabah/projects/anygym/src/lib/badges/catalog.ts): extend `BADGE_IDS`, `BadgeId`, and tier definitions for approved missing achievements.
- Keep existing IDs and thresholds stable; introduce distinct IDs for additional thresholds if G approves them.
- [src/lib/badges/rules.ts](/Users/rabah/projects/anygym/src/lib/badges/rules.ts): extend `BadgeFacts` and `earnedBy()` for workout-based rules.
- Create `src/lib/badges/runRules.ts`: pure finished-run eligibility and distance-threshold rules; export through `src/lib/badges/index.ts`.
- Create small pure helpers for city normalization and Iron Week only if existing plan/schedule helpers cannot express the chosen rules.
- [src/lib/badges/words.ts](/Users/rabah/projects/anygym/src/lib/badges/words.ts): add names and tier labels for every added ID.
- [src/lib/badges/progress.ts](/Users/rabah/projects/anygym/src/lib/badges/progress.ts): extend `badgeProgress()` with truthful locked hints and progress for new singles and families.
- [src/lib/badges/finishPick.ts](/Users/rabah/projects/anygym/src/lib/badges/finishPick.ts): retain the highest-tier-per-family and three-badge limit for added families.
- [src/db/finishEarned.ts](/Users/rabah/projects/anygym/src/db/finishEarned.ts): extend `badgeContext()` with trustworthy gym, set, plan and city facts; keep `workoutEarned()` and `awardOnSave()` as the workout integration.
- [src/db/badges.ts](/Users/rabah/projects/anygym/src/db/badges.ts): adapt `awardBadges()` and lookup helpers for both workout and run sources without changing existing rows’ meaning.
- [src/db/runs.ts](/Users/rabah/projects/anygym/src/db/runs.ts): integrate run award persistence with `finishRunRow()` and a retryable read path.
- [src/hooks/runEngine.ts](/Users/rabah/projects/anygym/src/hooks/runEngine.ts): carry newly persisted run awards into the finished state; preserve save, discard, and retry behavior.
- [src/screens/run/RunSummary.tsx](/Users/rabah/projects/anygym/src/screens/run/RunSummary.tsx): show only persisted awards for the finished run, using shared badge presentation.
- [src/hooks/useBadgesPage.ts](/Users/rabah/projects/anygym/src/hooks/useBadgesPage.ts): pass finished-run and other required facts to the trophy-case calculation.
- [src/screens/settings/BadgesScreen.tsx](/Users/rabah/projects/anygym/src/screens/settings/BadgesScreen.tsx): extend the existing grid and tier sheet; keep locked instructions visible and accessible.
- [src/screens/workout/finish/FinishBadges.tsx](/Users/rabah/projects/anygym/src/screens/workout/finish/FinishBadges.tsx): reuse the existing springs, pulse and finish sequence; add missing unlock wording or shine without replaying the full sequence.
- [src/ui/badges/BadgePicture.tsx](/Users/rabah/projects/anygym/src/ui/badges/BadgePicture.tsx): reuse earned/locked art and the offline fallback.
- [src/lib/badges/art.ts](/Users/rabah/projects/anygym/src/lib/badges/art.ts) and [src/hooks/useWarmBadgeArt.ts](/Users/rabah/projects/anygym/src/hooks/useWarmBadgeArt.ts): include eligible run art in prewarming without precaching all images.
- The nine PLAN-mentioned artworks are already under `public/badges/`, including locked variants; inspect and reuse them instead of copying `.design-ref` blindly.
- Update [public/art-manifest.json](/Users/rabah/projects/anygym/public/art-manifest.json) only if the shipped catalog or asset mapping changes.
- Use `src/lib/load/` helpers for Plate Master weight comparisons; UI must not calculate weight.
- Follow the repo’s file-size rule: split touched files over 400 lines without changing unrelated behavior.

### 3. Data model and migration

- Current schema is **13**; `badges` was added in schema 12 with primary key `id` and index `earnedAt`.
- Existing `EarnedBadge` is `{ id, earnedAt, sessionId }`; `sessionId` currently means a workout.
- Prefer an additive source discriminator and run ID while continuing to read legacy workout rows; avoid pretending a run ID is a workout ID.
- New optional, unindexed fields need no Dexie schema bump; add schema 14 only if an index or store is actually required.
- If schema changes, use an additive migration and test opening v13 data with every prior set and badge intact.
- Update [src/lib/backupChecks.ts](/Users/rabah/projects/anygym/src/lib/backupChecks.ts) validation and [src/lib/backup.ts](/Users/rabah/projects/anygym/src/lib/backup.ts) types for the chosen compatible shape.
- Test old backups with missing badge tables, current workout badge rows, and new run badge rows.
- Decide explicitly whether and how to award historical achievements after upgrade; never invent an earning date or replay old celebrations.

### 4. Edge cases and handling

- **Existing streak and tier conflict:** do not silently reinterpret `streak-7`, `streak-30`, or existing workout-tier rows.
- **Hotel Hero:** `Gym.type` is mutable and a workout can switch gyms; use evidence of a working set at a hotel, not the currently active gym alone.
- **Historical gym edits:** current `badgeContext()` resolves city from the mutable gym row; changing a gym later can rewrite history. Do not claim an uncertain historic city or hotel.
- **Globetrotter:** define distinct-city identity and whether workouts and runs both count; normalize consistently and do not infer location from GPS.
- **Iron Week:** “all planned workouts” is not necessarily the same as current `week-complete`; establish behavior for Quick workouts, changed plans, skipped days and no plan.
- **Plate Master:** resolve the SPEC’s 225 lb **or** 100 kg threshold and eligible barbell load types before coding; reject uncertain, warm-up and machine loads.
- **Run distances:** use saved `distanceM`, inclusive thresholds and a defined half-marathon distance; exclude active and discarded runs.
- A run offering Discard/Keep must not leave a permanent award for a discarded run; coordinate award timing with that choice.
- Multiple thresholds crossed at once must all persist, while the celebration groups tiers correctly.
- Double finish, concurrent tabs, reload and undo must not duplicate awards or replay celebrations.
- A failed badge write must not lose a saved workout or run; retry and display only awards actually stored.
- Offline or missing art must show the existing labeled fallback, never a broken image or false earned state.
- Reduced motion, tap-to-skip, long names, screen reader labels and safe-area insets apply to both finish flows.

### 5. Tests

- Vitest, `src/lib/badges/__tests__/rules-5.3.test.ts`: every new workout badge at threshold, just below it, and with ineligible facts.
- Vitest, `src/lib/badges/__tests__/runRules-5.3.test.ts`: 5K, 10K and half-marathon boundaries, simultaneous crossings, unfinished and discarded runs.
- Vitest, `src/lib/badges/__tests__/progress-5.3.test.ts`: locked instructions, tier progress, grouping, and already-earned state match the rules.
- Vitest, `src/db/__tests__/badges-5.3.test.ts`: concurrent/repeated awards, source attribution, first earning date and write-failure retry.
- Vitest, migration/backup tests: v13 upgrade if needed, legacy and new rows, old backups, and preservation of all sessions and sets.
- Vitest, finish selection tests: at most three visible, highest tier per family, accurate overflow.
- Playwright, `tests/badges-5.3.spec.ts`: finish qualifying workout, see one unlock, open trophy case, inspect earned date and locked hints.
- Playwright: finish qualifying run, verify persisted unlock; separately discard an eligible run and verify no award remains.
- Playwright: reload and revisit; no duplicate or replay; verify reduced motion and tap-to-skip.
- Playwright: simulate offline/missing art and badge-write failure; verify fallback, saved activity and retry.
- Run the UI flow on WebKit **iPhone SE** and **iPhone 17 Pro Max**, then the full SPEC 13.4 matrix; inspect screenshots and capture the required recordings.

### 6. Risks and coordination

- M18’s trophy case, assets, award-on-save and finish animation already exist; replacing them risks regressions and duplicate awards.
- `awardOnSave()` is currently fire-and-forget, and `workoutEarned()` retries failed badge writes on read; a run path needs equally explicit recovery.
- §17 and §17.1 disagree on thresholds; city identity, Iron Week semantics, Plate Master units and historical backfill need product decisions before those rules can be finalized.
- Item 5.2 is adjacent and may touch finish celebrations; coordinate shared files and avoid coupling badges to XP.
- PLAN asks to close art issue 3 **when live**; that belongs to the release owner after deployment, not this read-only preparation.
- This brief is based on source inspection; no files were edited and no test suite was run.