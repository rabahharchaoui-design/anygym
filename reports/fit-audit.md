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

### After (PLAN FIT1, branch build-fit1, round 2 with plan days)

Scenes added in round 2: plan-plain and plan-rich (a plan day: the bar also carries "Next up" and
"Day 1 again · you did 6 of 37 sets", about 50 pt taller; plan-rich has 2 PRs, a badge and a level up,
no "+X%" because the last time was not this plan day), and long-pr (rich, the first PR is "Barbell
Straight Leg Romanian Deadlift", which wraps).

| Phone | Scene | Content height / visible height | Scrolls? | Lowest first screen piece ends / bar top |
| --- | --- | --- | --- | --- |
| iPhone SE | plain | 448 / 590 | no (142 free) | XP bar 324 / 590 |
| iPhone SE | rich | 757 / 590 | below the fold only | first PR row 500 / 590 |
| iPhone SE | plan-plain | 471 / 542 | no (71 free) | XP bar 347 / 542 |
| iPhone SE | plan-rich | 717 / 542 | below the fold only | first PR row 516 / 542 |
| iPhone SE | long-pr | 769 / 590 | below the fold only | first PR row 512 / 590 |
| iPhone 15 | plain | 448 / 580 | no (132 free) | XP bar 325 / 580 |
| iPhone 15 | rich | 738 / 580 | below the fold only | first PR row 502 / 580 |
| iPhone 15 | plan-plain | 471 / 532 | no (61 free) | XP bar 347 / 532 |
| iPhone 15 | plan-rich | 698 / 532 | below the fold only | first PR row 518 / 532 |
| iPhone 15 | long-pr | 749 / 580 | below the fold only | first PR row 513 / 580 |
| iPhone 17 Pro Max | plain | 544 / 680 | no (136 free) | XP bar 404 / 680 |
| iPhone 17 Pro Max | rich | 863 / 680 | below the fold only | first PR row 600 / 680 |
| iPhone 17 Pro Max | plan-plain | 566 / 632 | no (66 free) | XP bar 427 / 632 |
| iPhone 17 Pro Max | plan-rich | 815 / 632 | below the fold only | first PR row 616 / 632 |
| iPhone 17 Pro Max | long-pr | 871 / 680 | below the fold only | first PR row 608 / 680 |

The document never scrolls (scrollHeight = innerHeight on all three). First screen, no scroll, on
all three phones: the workout name, "Nice work.", the saved line (and on a plan day the lifts
finished line), Total lifted with "+X% vs last time" on its label row, Sets and Time side by side
with the week ring at their right, the XP gain with the level ("New level" when reached) and the bar
with "N XP to level M" at its end, then the new badge at 64 pt (its "New badge" label beside the
art) and the first PR row (the name and the new set on one line, what it added and the set's words
on the line under). Below the fold: further PR rows, the streak, the stamp, what earned the XP (one
wrapping line) and the exercises (closed by default). The pinned bar's "Next up" line is one line
(a long day name ends in an ellipsis there). Largest text: the page scrolls and the last row ends
above the Done bar on all three (reports/fit/finish-after-largest-end-*).

Short screens (height up to 700 pt: the SE, and the iPhone 15 browser viewport) use tighter gaps, a
76 pt ring and slightly smaller "Nice work." and total; the 17 Pro Max keeps the roomier spacing.
