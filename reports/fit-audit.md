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
