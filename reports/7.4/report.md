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
| 6 | Workout sheets' actions (Discard workout?, Finish anyway?, Set not saved, Undo did not finish, the weight picker's Done, Edit set's Save, rest and note Save, Import's set Save) use the shared `ui/Button`; the filled `logButton` and boxed `secondaryButton` copies are deleted. | ![](before/discard-workout-sheet-iphone-15.png) ![](before/weight-picker-sheet-iphone-15.png) | ![](after/discard-workout-sheet-iphone-15.png) ![](after/weight-picker-sheet-iphone-15.png) |
| 7 | The line under a sheet title is left aligned like the title (workout sheets, coach sheets, deck sheets). | (same pictures as 6) | (same pictures as 6) |
| 8 | Exercise menu as Monolith rows: hairline under each, Move up and Move down split by a hairline, no filled boxes. `src/screens/workout/ExerciseMenu.module.css` | ![](before/exercise-menu-iphone-15.png) | ![](after/exercise-menu-iphone-15.png) |

No colour, radius or motion number was added: every value is a token from `src/styles/tokens.css`; no transition was added or retimed. No wording changed.

## Left for the owner

See the second table of [audit.md](audit.md): tab title position (Today pinned at the top, Plan, History and You under an empty bar row, Run's small heading); giant titles on some pushed screens only; the 16 pt side margin of the workout and onboarding (FIT2 fitted); the Quick deck's boxed Swap, Remove, Keep against the builder's words over a line; the mixed case week line on Today. Each is a layout or product call, and most would need a new fit audit.

## Gates
