# Fit audit: what fits on one screen

Started by PLAN FIT1 (FIN-FIT, G Dec 17). A later item (FIT-ALL) extends this file to every screen.

How it is measured: Playwright WebKit with the iPhone SE (375 x 667), iPhone 15 and iPhone 17 Pro Max
profiles (their browser viewports: 375 x 667, 393 x 659, 440 x 763; the Home Screen app has more room,
so these are the stricter case). The finish screen is a fixed frame whose `<main>` scrolls, so the
number that matters is that `<main>`'s scrollHeight against its own height (the space above the
pinned Done bar). The document itself never scrolls on this screen (scrollHeight = innerHeight).
Spec: tests/finish-fit-fit1.spec.ts. Screenshots: reports/fit/finish-before-* and finish-after-*.

Scenes:
- plain: a workout with no PR, no new badge, no level up, no streak (the week ring and XP show).
- rich: 2 PRs with "+14% vs last time", one new badge, a level up, a 1 week streak.

## Finish screen

### Before (s4-run at 6b1c6d92)

| Phone | Scene | main scrollHeight / visible height | Scrolls? |
| --- | --- | --- | --- |
| iPhone SE | plain | 1213 / 590 | yes, 623 px hidden |
| iPhone SE | rich | 1789 / 590 | yes, 1199 px hidden |
| iPhone 15 | plain | 1179 / 580 | yes, 599 px hidden |
| iPhone 15 | rich | 1759 / 580 | yes, 1179 px hidden |
| iPhone 17 Pro Max | plain | 1254 / 680 | yes, 574 px hidden |
| iPhone 17 Pro Max | rich | 1866 / 680 | yes, 1186 px hidden |

On every phone the week ring is cut by the Done bar on the first screen, the XP section, PRs and
badges are all below the fold, and the exercise list is open by default.

### After (PLAN FIT1, branch build-fit1)

| Phone | Scene | main scrollHeight / visible height | Real content height | Scrolls? | Lowest first screen piece / bar top |
| --- | --- | --- | --- | --- | --- |
| iPhone SE | plain | 590 / 590 | 490 | no (100 px free) | XP bar 358 / 590 |
| iPhone SE | rich | 849 / 590 | 849 | below the fold only | first PR row 570 / 590 |
| iPhone 15 | plain | 580 / 580 | 490 | no (90 px free) | XP bar 358 / 580 |
| iPhone 15 | rich | 827 / 580 | 827 | below the fold only | first PR row 570 / 580 |
| iPhone 17 Pro Max | plain | 680 / 680 | 544 | no (136 px free) | XP bar 404 / 680 |
| iPhone 17 Pro Max | rich | 856 / 680 | 856 | below the fold only | first PR row 606 / 680 |

The document never scrolls (scrollHeight = innerHeight on all three). First screen, no scroll, on
all three phones: the workout name, "Nice work.", "Workout saved", Total lifted with "+14% vs last
time" on its label row, Sets and Time side by side with the week ring at their right, the XP gain
with the level ("New level" when reached) and the bar with "N XP to level M" at its end, then (rich)
the new badge at 64 pt and the first PR row. Below the fold (rich): the second PR row, the streak,
the XP lines ("Workout +100  6 sets +30  2 new records +100") and the exercises (closed by default).
Largest text: the page scrolls and the last row ends above the Done bar on all three
(reports/fit/finish-after-largest-end-*).

Caveat: the scenes are Quick workouts (no "Next up" line in the bar). On a plan day the bar is
taller by the Next up line, so a rich workout's first PR row moves below the fold on an SE; a plain
workout still fits (90 px free).
