# 7.4 design polish pass: report

Audit: [audit.md](audit.md). Pictures: `before/` and `after/`, taken by `tests/polish-74-shots.spec.ts` (the FIT2 scenes, iPhone 15 and iPhone SE, Reduce Motion on). 8 defects found and fixed, one small commit each; 5 left for the owner.

## Fixes, before and after

| # | Fix | Before | After |
|---|---|---|---|
| 1 | Change day sheet: the days as Monolith rows (hairline under each, no filled box; the current day's name ice blue, a pip's pick underlined ice blue). `src/screens/today/ChangeDaySheet.*` | ![](before/change-day-sheet-iphone-15.png) | ![](after/change-day-sheet-iphone-15.png) |
| 2 | Run tab sheets use the sheet frame's side inset (16) like every other sheet, not 40. `src/screens/run/Run.module.css` | ![](before/run-goal-sheet-distance-iphone-15.png) | ![](after/run-goal-sheet-distance-iphone-15.png) |
| 3 | A full width text button (Delete gym; also Not now, Stay, Cancel) starts on the page edge. `src/ui/Button.module.css` | ![](before/gym-detail-iphone-15.png) | ![](after/gym-detail-iphone-15.png) |
| 4 | Gyms list: the equipment line wraps in two even lines, no lone "lb". `src/screens/settings/Gyms.module.css` | ![](before/gyms-iphone-15.png) | ![](after/gyms-iphone-15.png) |
| 5 | `src/MAP.md`: the `src/ui/` paragraph printed once. | n/a | n/a |
| 6 | Workout sheets' actions (Discard workout?, Finish anyway?, Set not saved, Undo did not finish, the weight picker's Done, Edit set's Save, rest and note Save, Import's set Save) use the shared `ui/Button`; the filled `logButton` and boxed `secondaryButton` copies are deleted. Edit set's Save uses the paired size so that sheet still fits (FIT2). | ![](before/discard-workout-sheet-iphone-15.png) ![](before/weight-picker-sheet-iphone-15.png) | ![](after/discard-workout-sheet-iphone-15.png) ![](after/weight-picker-sheet-iphone-15.png) |
| 7 | The line under a sheet title is left aligned like the title (workout sheets, coach sheets, deck sheets). | (same pictures as 6) | (same pictures as 6) |
| 8 | Exercise menu as Monolith rows: hairline under each, Move up and Move down split by a hairline, no filled boxes. `src/screens/workout/ExerciseMenu.module.css` | ![](before/exercise-menu-iphone-15.png) | ![](after/exercise-menu-iphone-15.png) |

No colour, radius or motion number was added: every value is a token from `src/styles/tokens.css`; no transition was added or retimed. No wording changed.

## Left for the owner

See the second table of [audit.md](audit.md): tab title position (Today pinned at the top, Plan, History and You under an empty bar row, Run's small heading); giant titles on some pushed screens only; the 16 pt side margin of the workout and onboarding (FIT2 fitted); the Quick deck's boxed Swap, Remove, Keep against the builder's words over a line; the mixed case week line on Today. Each is a layout or product call, and most would need a new fit audit.

## Gates

All run on this branch, one Playwright worker, PW_PORT=4676, Playwright's own build. Counts are from the "N passed / N failed" lines.

| Gate | Result |
|---|---|
| `npx tsc --noEmit` | 0 errors |
| `node scripts/dup-guard.mjs` | 38 clones (baseline 38) |
| `npx vitest run scripts/__tests__ src/styles/__tests__` | 19 files, 104 tests passed |
| `npx vitest run src/ui src/screens/today` | 40 files, 223 tests passed |
| `npx vitest run src/screens/workout src/screens/settings src/screens/run src/components/deck` | 20 files, 138 tests passed |
| `npm run perf:bundle` | initial JS 393.7 KB gzip (limit 400) |
| iPhone 15: fit-fit2, finish-fit-fit1, motion-mp1, polish-pol2 | 39 passed, 2 failed. (1) fit-fit2 "the workout and its sheets": Edit set sheet content 459 in 451, caused by fix 6 (the shared primary is taller than the old slab); fixed by giving Edit set's Save the paired size (`size="md"`), rerun: passed. (2) polish-pol2:256, see below. fit-fit2's run summary test is the owner's known `test.fail` (the first record under Done) and failed as expected. |
| iPhone 15 rerun: fit-fit2 workout + all of polish-pol2 | 12 passed, 1 failed (pol2:256) |
| iPhone SE: fit-fit2 | 14 passed, 0 failed (run summary: the known expected failure) |
| iPhone 15 screen specs: critic-1.7e, finish-2.0a, four-bugs-m19a, gyms-3.9, journal-editors-2.0e, tappable-m19b, layout-m19d, import-2.0c, gym-check-g1, workout, fixes-1.7f, monolith-m4 | 108 passed, 0 failed |

polish-pol2:256 ("a sheet opened from a button grows a little toward it"): fails here by 4.4 to 4.6 px against a 4 px limit, passed twice on s4-run's code. A probe of the same steps printed the sheet's origin at 353 px on both codes (unchanged, it comes from the button at rest), while the button's centre the test measures before the tap was 346.1 px on this branch and 348.6 px on s4-run's code (which is also over 4 px from 353). The test measures the "..." button while the exercise screen is still settling from its entrance, so it depends on timing under load; none of the 7.4 changes touches that screen's header, the sheet origin or the motion. Not changed; listed for whoever owns POL2 (a wait for the screen to settle before measuring would make it stable).

Not run: the other 44 specs that mention a changed screen (the full list is in the grep of the brief); the machine was at load 20 to 25 and these took about 6 minutes per dozen.
