Codex brief for PLAN item 7.5, written Dec 17 20:25 at commit 86969729. SPEC.md wins if they disagree; code may have moved since.

## Item 7.5: implementation brief

**Scope:** [PLAN.md:147](/Users/rabah/projects/anygym/PLAN.md:147) calls for the final merge gate and a full iPhone hand-test list. It does not call for a new feature. Complete 7.3 and 7.4 first; record failures rather than declaring the gate passed.

### Applicable SPEC and acceptance checks

- **§0, §2:** No guessed data, exact plate math, offline-first behavior, private data stays on the phone, and transactional writes.
- **§3, §14:** A new user can complete intake, go back, skip optional personal questions, choose equipment, and get a plan that fits the answers.
- **§5.2–5.5:** Load input matches the exercise; drawn plates and displayed total agree exactly; unknown bar or machine resistance is never invented.
- **§7.2:** Swap offers supported alternatives for the active gym, with an understandable reason.
- **§7.4:** Time budget remembers the choice per gym, explains cuts, and preserves the first two compound lifts.
- **§9.1–9.3:** Backup exports all data; restore previews its contents; imported history is reviewed, uncertainties are visible, and ordering is preserved.
- **§12.1–12.4, §12.9–12.11:** A run can start, show honest GPS and pace state, pause, finish, and appear in history; routes remain local and survive backup.
- **§13.1–13.4:** Clear actions and errors, zero console errors, reduced motion, 130% text, accessible controls, safe areas, and no clipping or horizontal overflow.
- **§20.0–20.2, §20.4:** Follow the current Monolith workout flow; suggested sets log promptly, rest starts, and logged work appears in the finished workout.
- Apply the full device matrix in §13.4 at the gate; the requested SE and 17 Pro Max are the short and tall iPhone checks, not substitutes for that matrix.
- Use §14’s roughly two-minute intake target, which supersedes the older §7.1 flow; do not silently treat §13.3’s older 60-second target as the current funnel design.

### Deliverables and code map

- Create or update [reports/session-7.md](/Users/rabah/projects/anygym/reports/session-7.md) with the tested commit, commands and results, screenshot paths, open decisions, failures, and the hand-test list.
- Make the quick hand check usable in about five minutes as [PROMPT.md:18](/Users/rabah/projects/anygym/PROMPT.md:18) requires; provide a separate outdoor-run extension and setup steps for import and restore.
- The list should name each tap, expected result, and a place to record pass/fail, device, iOS version, build, and evidence.
- Use a synthetic history file for the hand test; never copy the private history file into the public repository or report.
- Inspect [src/screens/intake/IntakeScreen.tsx](/Users/rabah/projects/anygym/src/screens/intake/IntakeScreen.tsx) and `src/db/intake.ts` (`saveIntake`, `needsIntake`) for intake failures.
- Inspect [src/screens/workout/WorkoutScreen.tsx](/Users/rabah/projects/anygym/src/screens/workout/WorkoutScreen.tsx), `SetTable.tsx`, and `src/db/workoutSets.ts` (`logSet`) for logging failures.
- Inspect [src/components/load/PlateDiagram.tsx](/Users/rabah/projects/anygym/src/components/load/PlateDiagram.tsx) and `src/lib/load/` for plate failures; all weight arithmetic belongs in `lib/load/`.
- Inspect [src/screens/workout/SwapSheet.tsx](/Users/rabah/projects/anygym/src/screens/workout/SwapSheet.tsx), `src/lib/swap.ts` (`swapCandidates`, `applySwap`), and `src/db/swaps.ts` (`swapExercise`, `undoSwap`).
- Inspect [src/screens/workout/TimeBudgetSheet.tsx](/Users/rabah/projects/anygym/src/screens/workout/TimeBudgetSheet.tsx), `src/lib/timeBudget.ts` (`trimDay`, `applyTrim`), and `src/db/timeBudget.ts` (`rememberBudget`, `setWorkoutTrim`).
- Inspect [src/screens/settings/ImportReview.tsx](/Users/rabah/projects/anygym/src/screens/settings/ImportReview.tsx), `src/lib/import/anygymImportV1.ts` (`parseImportText`), and `src/db/importHistory.ts` (`writeImport`, `undoImport`).
- Inspect [src/screens/settings/useBackup.ts](/Users/rabah/projects/anygym/src/screens/settings/useBackup.ts) and `src/db/backup.ts` (`exportBackup`) for backup and restore issues.
- Inspect [src/screens/run/RunScreen.tsx](/Users/rabah/projects/anygym/src/screens/run/RunScreen.tsx), `LiveRun.tsx`, `src/hooks/runEngine.ts`, and `src/db/runs.ts` (`saveLiveRun`, `finishRunRow`) for run failures.
- Change application files only to fix reproduced gate failures; use existing components and helpers and keep each fix within the responsible item and lane.
- The orchestrator owns the merge, PLAN status, and [RELEASES.md](/Users/rabah/projects/anygym/RELEASES.md); Codex does not merge or tick PLAN items.

### Data model and migration

- **No schema change is needed for the gate itself.** [src/db/schema.ts](/Users/rabah/projects/anygym/src/db/schema.ts:157) currently declares version 13.
- Gate fixtures must cover sessions, sets and their original load units and breakdowns, gyms, plans, imported history, and finished runs with route points.
- If a separately approved fix truly needs storage changes, use an additive Dexie version and test opening the preceding version with every existing set intact.
- Extend backup validation and round-trip tests for any new persisted field; do not turn an active run into an active run on restore.

### Hand-test sequence and difficult cases

- **Setup:** On the installed iPhone app, record build and iOS version; protect existing data with a verified backup before any destructive restore test.
- **Intake:** Start with a fresh test installation or isolated test device; choose a hotel gym, go back once, skip a personal answer, and confirm the revealed plan fits the equipment.
- **Workout:** Start a plan day, log at least three sets, edit one value, finish, and verify the saved sets and exercise order in History.
- **Plate diagram:** On a 45 lb bar add 45 and 25 per side; verify symmetric plates and 185 lb, remove the outer pair, and check 135 lb.
- **Unknown resistance:** Use a Smith or plate-loaded machine without a saved base; check that the app asks or shows the unknown component rather than guessing.
- **Swap:** Swap for a supported alternative, log it, and verify the original logged sets remain attributed correctly; exercise Undo where offered.
- **Time:** Pick a short budget, read the cuts and fit estimate, start, and confirm the actual workout reflects the preview and retains the first two compounds.
- **Import:** Review a synthetic file containing an uncertain set; correct it, confirm, and verify exercise, set order, and Imported labeling.
- **Backup:** Export through iOS sharing, verify a file was actually saved, then test preview and restore on an isolated device or disposable data set.
- **Outdoor extension:** Grant GPS, start outside, check distance and time, pause and resume, hold to end, and inspect the saved route and history.
- On the real phone, also check sunlight readability, screen dimming and lock behavior, wake lock, GPS gaps, and music/voice behavior; mocked WebKit cannot prove these.
- Test loss of signal after first load and verify the workout remains usable; a missing map tile must not imply missing GPS.
- Test kill/reopen during a workout and run: preserve saved work, show an honest paused/gap state, and do not invent elapsed distance.
- Attempt restore during an active workout and active run: it must be refused without damaging either activity.
- Double taps, failed writes, and repeated imports must not create duplicate sets or sessions; surface failures and retain recoverable input.

### Automated tests and gate

- Run the existing Vitest suite first; add focused regression tests only for reproduced gaps.
- Plate regression: assert exact totals, both units, unknown base, sleeve overflow, and save/read of the original load breakdown.
- Swap and budget regression: assert logged-set attribution, undo, per-gym remembered budget, trim order, and protected compounds.
- Import and backup regression: assert uncertainty edits, ordering, duplicate handling, rollback on failure, and complete workout/run round trips.
- Run regression: assert pause, gap and restore state, no fabricated distance or pace, and refusal of restore while active.
- Run [tests/golden/01-intake-first-workout.spec.ts](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts), `02-log-finish-history.spec.ts`, `05-plate-math.spec.ts`, and `06-backup-export-import.spec.ts`.
- Run `tests/swap-3.4.spec.ts`, `tests/import-3.2.spec.ts`, `tests/backup.spec.ts`, and the existing `tests/verify-4.3.spec.ts` / `verify-4.4*.spec.ts` run coverage.
- Fill the explicit placeholder in [tests/golden/09-run-start-pause-finish.spec.ts](/Users/rabah/projects/anygym/tests/golden/09-run-start-pause-finish.spec.ts): fake GPS, start, pause, finish, and assert the saved run appears in History.
- On **iPhone SE** and **iPhone 17 Pro Max**, assert reachable controls, readable totals and labels, no horizontal overflow, and no clipping at 100% and 130% text; capture screenshots.
- Run the full Playwright device matrix, the SPEC 13.3 monkey and edge-case tests, and check for console errors; record skips and expected failures explicitly.
- Run the session’s independent ux-critic on every touched screen; fix blockers and have the tester recheck, within the gate’s stated three-round limit.
- A failed gate stays unmerged. After a passing gate, the orchestrator follows the current batched deploy procedure, checks Pages and the live build, and records the result.

### Known conflicts and release risks

- **7.3 remains open:** its initial-JS target is under 400 KB gzip; the 7.1 PLAN note reports 566.3 KB. `scripts/perf-budget.mjs` checks growth against a baseline, so a green baseline check alone does not prove 7.3.
- **7.4 remains open:** its design pass and before/after evidence are prerequisites for a credible final visual gate.
- The golden run journey is currently `test.fixme`; existing run tests do not make that placeholder a passing golden test.
- PLAN 7.2 records unresolved SPEC gaps: plate inventory toggles, collars, editable standard bars, kg color defaults, and music-link behavior. Put these before G for a decision; do not silently waive them.
- PLAN also records a time-estimate rest discrepancy and an unverified shortened-day Next up swap case; exercise both in the gate.
- The prior session’s reported real-phone limitations include GPS, wake lock, background behavior, audio, and animation feel. Keep them pending until a real device test supplies evidence.
- The working tree already contains unrelated report changes; the builder must preserve them and record exactly which commit was tested.
- This is a read-only pre-planning brief: no files were edited and no tests or real-device checks were run.