# Fit audit: what fits on one screen

Started by PLAN FIT1 (FIN-FIT, the owner Dec 17). A later item (FIT-ALL) extends this file to every screen.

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

## Every screen (PLAN FIT2, FIT-ALL)

the owner, Dec 17 1:15 and 1:17 AM: every glance or one decision screen (summaries, confirmations, onboarding
and setup steps, short forms, sheets) fits with no scroll on iPhone SE, iPhone 15 and iPhone 17 Pro
Max, the primary button visible and nothing under a pinned bar; long lists and the How to section
scroll. Scrolling beats extra buttons, taps and pages: no screen is split, no "more" button added.

How it is measured (tests/fit-audit-fit2.spec.ts, tests/helpers/fit.ts, scenes in
tests/helpers/fitScenes/): Playwright WebKit, the same three browser viewports as FIT1 (375 x 667,
393 x 659, 440 x 763; the Home Screen app has more room, so this is the stricter case), reduced
motion, realistic seeded data. The Run screens are read with the phone's safe areas (the run helper
sets them). For each screen and sheet:
- the scroll container: the top sheet's own scroller when a sheet is open, else the shell's page
  scroller, else the tallest scrolling element;
- content / visible height: where the last word, control, picture or card ends (plus the scroller's
  bottom padding) against the scroller's height. The raw scrollHeight is not used for tab pages:
  the shell pads every tab page to 100% + 32 px on purpose (the iOS rubber band), so it never reads
  below that. Content in a fixed frame (the Run tab, Quick's builder) is not scrolled to; there the
  check is that nothing is under a bar or cut off. On a pushed screen (no tab bar) the shell still
  pads the page by the hidden tab bar's height: that empty room is counted as 16 pt, not in full;
- P: the primary button is not fully shown on the first screen (below a pinned bar's top or the
  screen's bottom, or covered);
- U: scrolled to the end, a word, control or picture still ends under a pinned bar (the tab bar, a
  pinned call to action, the finish bar), or is cut off by a frame that clips it;
- L: the same at the largest text (every size x1.3): scrolling is then allowed, but nothing may sit
  under a bar and the primary must stay reachable.
A MUST FIT screen fits when content <= visible height, no P and no U. Data: reports/fit/audit-before.jsonl
and audit-after.jsonl; the tables are written by `node scripts/fit-audit-table.mjs before after`.

### Summary (PLAN FIT2)

85 screens and sheets measured on each of the three phones (255 readings), 57 MUST FIT, 28 MAY SCROLL.
Before: 20 MUST FIT screens failed on at least one phone (scroll, primary hidden, or under a bar,
counting the largest text). After: 9, of which 6 wait for the owner (below) and 3 are the live run at the
largest text on the 17 Pro Max only (see "Unsure").

Screens changed (before and after pictures in reports/fit/<screen>-before|after-<phone>.png):
- Every onboarding step on the short phones (SE and the iPhone 15 browser, up to 700 pt tall): one
  rule in the step shell (Intake.module.css): gaps 16 to 12, the end padding 32 to 16, a 52 pt row
  instead of 62 (still past the 48 pt tap), the question heading a step smaller (new tokens
  --row-min-short, --text-mono-heading-short); the schedule step's choices and note a step closer.
  Goal, focus, schedule, easy on now fit (they scrolled 7 to 76 pt); the others gain room. The 17 Pro
  Max is unchanged.
- Gym detail: Name and City side by side (each takes the row again at a size where two do not
  fit), settings groups 16 instead of 24 apart on short screens (the shared settings group, so You
  and Gyms gain a little too). Scrolled 44 to 156 pt, now fits.
- Edit set (iPhone 15, Reps was 10 pt under Save) and the weight picker: the plate sheet's short
  screen spacing now applies up to 700 pt tall (it was 640).
- The Run sheets (goal, settings, first run, GPS, share): the sheet frame already keeps the home
  indicator's room, the Run sheets added it a second time; now once, and a step closer on short
  screens. Run settings' Done was 4 pt under the edge on the iPhone 15; fixed. "Before your first
  run" could not scroll, so at the largest text Got it was off the screen; it scrolls now when it
  has to (the same sheet as before when it fits).

Screens that already fit: every other MUST FIT screen in the table (the confirmations, the workout's
sheets, Quick's builder, the Run tab's start, countdown, live and pause, the load errors, History's
empty state, the gym switch, Restore, Report a problem, Auto level up).

MAY SCROLL, and why (each row's reason is in the table): lists and references that grow with the
data (History, the exercise picker, the plan viewer, You, Badges, the equipment checklists, the
import review, Quick's target menu), and pages whose first screen holds the decision while the rest
is a feed under it, which the owner's 1:17 AM note keeps on one scrollable page: Today (the day card and
Start on the first screen; the week, coach notes and Quick under it), the workout day list (Start
next pinned), the exercise screen (the current set and Log set on the first screen; more set rows
and How to below), and Quick's deck with its review list under it (PLAN Q5). For these the primary
button is still checked on the first screen, and it shows on every phone.

### The owner's decisions of Dec 20 (FIT2b, branch build-fit2b on the Dec 21 integration)

The owner approved FIT2 and decided the screens left for him:

1. About you: side by side. The screen holds Name, Height and Age (the bodyweight question is a
   hidden step, so there is no weight field here): Height's wheels and Age now sit side by side under
   the height unit (Centimeters | Feet and inches stays a full row, so its words are never cut). Each
   keeps its label; Age's six ranges stay two across in their half (48 pt rows). Rule: two columns
   when the row holds two of 10 em (every phone from the SE up at normal text); at 320 wide or the
   largest text the pair stacks again. On short screens (up to 700 pt) the groups and the name sit a
   step closer and the name's line is the 48 pt tap.
   Content / visible: SE 693 / 479 -> 466 / 479, iPhone 15 695 / 470 -> 467 / 470, 17 Pro Max
   688 / 569 -> 520 / 569. Fits on all three; nothing under a bar at the largest text.
2. Plan reveal: may scroll (the owner's decision of Dec 20). MAY SCROLL in this file and in
   tests/fit-fit2.spec.ts, which checks the plan's name, its summary line and Looks good on the first
   screen on all three phones (they are).
3. New gym: the five kinds of place as a 2 x 3 grid (two columns, 56 pt cells, a label on up to two
   lines, never cut), the picked kind's hint on a line under the grid (its two line room kept, so
   nothing moves when it appears; each kind's button still carries its hint for a screen reader),
   Name and City side by side. Still one choice group ("What kind of place", toggle buttons).
   Rule: two columns when the row holds two of 9.5 em; at 320 wide or the largest text the kinds
   (and Name and City) stack in one column. Both entry points:
   from You, Gyms: SE 687 / 497 -> 430 / 430, iPhone 15 689 / 487 -> 431 / 431, 17 Pro Max 671 / 587 -> 431 / 431;
   from the gym sheet: SE 687 / 457 -> 430 / 430, iPhone 15 689 / 447 -> 431 / 431, 17 Pro Max 671 / 547 -> 431 / 431.
   Fits on all three (the sheet is as tall as its content).
4. Run summary: kept as it is, may scroll (the owner's decision of Dec 20). MAY SCROLL here and in
   the fit spec, which checks the route, the stats, the first record and Done on the first screen with
   a seeded run that has both the GPS wait note and a new badge (5K). Finding: with the note (two
   lines under the stats) the first record ends under Done: by 64 pt on an SE (ends 658, room to
   594), 73 on an iPhone 15, 27 on a 17 Pro Max. Not changed (the owner kept the screen as it is);
   the check is marked as an expected failure until the owner decides. Proposal: the note under the
   first record, or the route hero 64 pt shorter on screens up to 700 pt tall.

Pictures: reports/fit/onboarding-about-you-fit2b-before|after-<phone>.png,
new-gym-sheet-fit2b-before|after-<phone>.png and new-gym-sheet-from-the-switch--fit2b-before|after-<phone>.png
(before: the integration with FIT2 merged, a0dc934c; after: build-fit2b).

Re-walk of every screen on build-fit2b (on top of MP1, PERF1, POL2, FIT1, DECK1 and the link
card): 86 screens on the three phones (the 85 of FIT2 plus Quick's deck at DECK1's second pass).
No MUST FIT screen that fit on build-fit2 fails here: the sheets with POL2's scale, the toggles,
the search field and the finish screen measure as before. DECK1's line "You have seen every
option. Here they are again." keeps the card's Swap and Keep and Start on the first screen on all
three phones, the SE too. Only flags left: the run summary's first record with the GPS note (above)
and the live run's pace unit at the largest text on the 17 Pro Max (Unsure, below).
Data: reports/fit/audit-pre2b.jsonl (a0dc934c) and audit-integ.jsonl (build-fit2b).

#### build-fit2 (after) against build-fit2b (integ)

#### MUST FIT (55)

| Screen | iPhone SE after | iPhone 15 after | iPhone 17 Pro Max after | iPhone SE integ | iPhone 15 integ | iPhone 17 Pro Max integ | after | integ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Onboarding: goal | 479 / 479 | 470 / 470 | 547 / 569 | 479 / 479 | 470 / 470 | 547 / 569 | fits | fits |
| Onboarding: goal (picked) | 479 / 479 | 470 / 470 | 553 / 569 | 479 / 479 | 470 / 470 | 553 / 569 | fits | fits |
| Discard workout? sheet | 234 / 241 | 236 / 243 | 238 / 245 | 234 / 241 | 236 / 243 | 238 / 245 | fits | fits |
| Onboarding: units | 479 / 479 | 470 / 470 | 553 / 569 | 479 / 479 | 470 / 470 | 553 / 569 | fits | fits |
| Onboarding: focus | 445 / 479 | 448 / 470 | 480 / 569 | 445 / 479 | 448 / 470 | 480 / 569 | fits | fits |
| Time budget sheet (workout) | 269 / 277 | 272 / 280 | 276 / 284 | 269 / 277 | 272 / 280 | 276 / 284 | fits | fits |
| Finish (FIT1, a rich plan day) | 717 / 542 (+175) | 698 / 532 (+166) | 815 / 632 (+183) | 717 / 542 (+175) | 698 / 532 (+166) | 815 / 632 (+183) | no | no |
| Focus parts sheet | 314 / 330 | 316 / 332 | 319 / 335 | 314 / 330 | 316 / 332 | 319 / 335 | fits | fits |
| Onboarding: focus (picked) | 445 / 479 | 448 / 470 | 480 / 569 | 445 / 479 | 448 / 470 | 480 / 569 | fits | fits |
| Time budget sheet (Today) | 269 / 277 | 272 / 280 | 276 / 284 | 269 / 277 | 272 / 280 | 276 / 284 | fits | fits |
| Weight picker sheet | 375 / 391 | 381 / 397 | 408 / 424 | 375 / 391 | 381 / 397 | 408 / 424 | fits | fits |
| Onboarding: experience | 566 / 569 | 558 / 561 | 646 / 665 | 566 / 569 | 558 / 561 | 646 / 665 | fits | fits |
| Move sheet (review) | 308 / 308 | 312 / 312 | 320 / 320 | 308 / 308 | 312 / 312 | 320 / 320 | fits | fits |
| Change day sheet | 379 / 387 | 380 / 388 | 383 / 391 | 379 / 387 | 380 / 388 | 383 / 391 | fits | fits |
| Edit set sheet | 453 / 461 | 459 / 461 | 486 / 494 | 453 / 461 | 459 / 461 | 486 / 494 | fits | fits |
| Finish anyway? sheet | 234 / 241 | 236 / 243 | 238 / 245 | 234 / 241 | 236 / 243 | 238 / 245 | fits | fits |
| Onboarding: days per week | 537 / 537 | 529 / 529 | 617 / 633 | 537 / 537 | 529 / 529 | 617 / 633 | fits | fits |
| Gear for this workout sheet | 444 / 470 | 445 / 471 | 448 / 474 | 444 / 470 | 445 / 471 | 448 / 474 | fits | fits |
| Set type sheet | 508 / 515 | 509 / 516 | 512 / 519 | 508 / 515 | 509 / 516 | 512 / 519 | fits | fits |
| Onboarding: schedule | 463 / 479 | 469 / 470 | 529 / 569 | 463 / 479 | 469 / 470 | 529 / 569 | fits | fits |
| Exercise menu | 425 / 433 | 426 / 434 | 429 / 437 | 425 / 433 | 426 / 434 | 429 / 437 | fits | fits |
| Rest after each set (menu page) | 269 / 277 | 271 / 279 | 273 / 281 | 269 / 277 | 271 / 279 | 273 / 281 | fits | fits |
| Onboarding: schedule (same days each week) | 472 / 479 | 463 / 470 | 546 / 569 | 472 / 479 | 463 / 470 | 546 / 569 | fits | fits |
| Builder minutes | 16 / 667 | 16 / 659 | 16 / 763 | 16 / 667 | 16 / 659 | 16 / 763 | fits | fits |
| How do you load this? sheet | 569 / 577 | 571 / 579 | 573 / 581 | 569 / 577 | 571 / 579 | 573 / 581 | fits | fits |
| Onboarding: minutes | 566 / 569 | 558 / 561 | 646 / 665 | 566 / 569 | 558 / 561 | 646 / 665 | fits | fits |
| Run start | 73 / 667 | 107 / 659 | 107 / 763 | 73 / 667 | 107 / 659 | 107 / 763 | fits | fits |
| Builder deck | 16 / 667 | 16 / 659 | 16 / 763 | 16 / 667 | 16 / 659 | 16 / 763 | fits | fits |
| Swap sheet | 545 / 562 | 542 / 559 | 599 / 616 | 545 / 562 | 542 / 559 | 599 / 616 | fits | fits |
| Onboarding: place | 537 / 537 | 529 / 529 | 617 / 633 | 537 / 537 | 529 / 529 | 617 / 633 | fits | fits |
| Run goal sheet (distance) | 144 / 167 | 145 / 202 | 152 / 209 | 144 / 167 | 145 / 202 | 152 / 209 | fits | fits |
| Run goal sheet (custom distance) | 427 / 450 | 431 / 488 | 445 / 502 | 427 / 450 | 431 / 488 | 445 / 502 | fits | fits |
| History (empty) | 510 / 667 | 524 / 659 | 490 / 763 | 510 / 667 | 524 / 659 | 490 / 763 | fits | fits |
| Onboarding: style | 569 / 569 | 561 / 561 | 649 / 665 | 569 / 569 | 561 / 561 | 649 / 665 | fits | fits |
| Run goal sheet (custom time) | 360 / 383 | 363 / 420 | 378 / 435 | 360 / 383 | 363 / 420 | 378 / 435 | fits | fits |
| Onboarding: cardio | 479 / 479 | 470 / 470 | 553 / 569 | 479 / 479 | 470 / 470 | 553 / 569 | fits | fits |
| Run goal sheet (intervals) | 352 / 376 | 359 / 383 | 379 / 403 | 352 / 376 | 359 / 383 | 379 / 403 | fits | fits |
| Onboarding: easy on | 431 / 431 | 422 / 422 | 505 / 521 | 431 / 431 | 422 / 422 | 505 / 521 | fits | fits |
| Run settings sheet | 479 / 503 | 484 / 496 | 491 / 515 | 479 / 503 | 484 / 496 | 491 / 515 | fits | fits |
| Before your first run sheet | 422 / 446 | 402 / 426 | 429 / 453 | 422 / 446 | 402 / 426 | 429 / 453 | fits | fits |
| Onboarding: exercises deck | 524 / 524 | 514 / 514 | 610 / 614 | 524 / 524 | 514 / 514 | 610 / 614 | fits | fits |
| Auto level up sheet | 431 / 442 | 434 / 445 | 419 / 430 | 431 / 442 | 434 / 445 | 419 / 430 | fits | fits |
| Run countdown | 667 / 667 | 625 / 659 | 729 / 763 | 667 / 667 | 625 / 659 | 729 / 763 | fits | fits |
| Onboarding: about you | 693 / 479 (+214) | 695 / 470 (+225) | 688 / 569 (+119) | 466 / 479 | 467 / 470 | 520 / 569 | no | fits |
| Report a problem sheet | 495 / 503 | 499 / 507 | 506 / 514 | 495 / 503 | 499 / 507 | 506 / 514 | fits | fits |
| New gym sheet | 687 / 497 (+190) | 689 / 487 (+202) | 671 / 587 (+84) | 430 / 430 | 431 / 431 | 431 / 431 | no | fits |
| Gym detail | 652 / 667 | 634 / 659 | 661 / 763 | 652 / 667 | 634 / 659 | 661 / 763 | fits | fits |
| Restore backup sheet | 347 / 384 | 348 / 385 | 331 / 368 | 347 / 384 | 348 / 385 | 331 / 368 | fits | fits |
| Load error (History) | 347 / 667 | 353 / 659 | 364 / 763 | 347 / 667 | 353 / 659 | 364 / 763 | fits | fits |
| Live run | 0 / 667 | 0 / 659 | 0 / 763 L | 0 / 667 | 0 / 659 | 0 / 763 L | fits | fits |
| Load error (Today) | 476 / 667 | 459 / 659 | 471 / 763 | 476 / 667 | 459 / 659 | 471 / 763 | fits | fits |
| Run paused | 0 / 667 | 0 / 659 | 0 / 763 L | 0 / 667 | 0 / 659 | 0 / 763 L | fits | fits |
| Gym switch sheet | 390 / 398 | 382 / 390 | 374 / 382 | 390 / 398 | 382 / 390 | 374 / 382 | fits | fits |
| End run confirm | 0 / 667 | 0 / 659 | 0 / 763 L | 0 / 667 | 0 / 659 | 0 / 763 L | fits | fits |
| New gym sheet (from the switch) | 687 / 457 (+230) | 689 / 447 (+242) | 671 / 547 (+124) | 430 / 430 | 431 / 431 | 431 / 431 | no | fits |

#### MAY SCROLL (31)

| Screen | iPhone SE after | iPhone 15 after | iPhone 17 Pro Max after | iPhone SE integ | iPhone 15 integ | iPhone 17 Pro Max integ | after | integ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Today (new user) | 689 / 667 (+22) | 695 / 659 (+36) | 709 / 763 | 689 / 667 (+22) | 695 / 659 (+36) | 709 / 763 | (may scroll) | (may scroll) |
| Add exercise picker | 4639 / 601 (+4038) | 4634 / 593 (+4041) | 4630 / 697 (+3933) | 4639 / 601 (+4038) | 4634 / 593 (+4041) | 4630 / 697 (+3933) | (may scroll) | (may scroll) |
| Workout day list | 1625 / 611 (+1014) | 1638 / 603 (+1035) | 1626 / 707 (+919) | 1625 / 611 (+1014) | 1638 / 603 (+1035) | 1626 / 707 (+919) | (may scroll) | (may scroll) |
| Quick target pick | 1213 / 667 (+546) | 1196 / 659 (+537) | 1198 / 763 (+435) | 1213 / 667 (+546) | 1196 / 659 (+537) | 1198 / 763 (+435) | (may scroll) | (may scroll) |
| Today (mid plan) | 1428 / 667 (+761) | 1417 / 659 (+758) | 1471 / 763 (+708) | 1428 / 667 (+761) | 1417 / 659 (+758) | 1471 / 763 (+708) | (may scroll) | (may scroll) |
| Exercise screen (first view) | 644 / 535 (+109) | 643 / 525 (+118) | 653 / 625 (+28) | 644 / 535 (+109) | 643 / 525 (+118) | 653 / 625 (+28) | (may scroll) | (may scroll) |
| Quick deck and review | 1171 / 667 (+504) | 1161 / 659 (+502) | 1261 / 763 (+498) | 1171 / 667 (+504) | 1161 / 659 (+502) | 1261 / 763 (+498) | (may scroll) | (may scroll) |
| Exercise screen (resting) | 644 / 471 (+173) | 643 / 461 (+182) | 653 / 561 (+92) | 644 / 471 (+173) | 643 / 461 (+182) | 653 / 561 (+92) | (may scroll) | (may scroll) |
| Add an exercise sheet (review) | 4193 / 601 (+3592) | 4194 / 593 (+3601) | 4177 / 697 (+3480) | 4193 / 601 (+3592) | 4194 / 593 (+3601) | 4177 / 697 (+3480) | (may scroll) | (may scroll) |
| Day preview (deck) | 655 / 667 | 647 / 659 | 751 / 763 | 655 / 667 | 647 / 659 | 751 / 763 | (may scroll) | (may scroll) |
| Today (workout in progress) | 669 / 667 (+2) | 680 / 659 (+21) | 702 / 763 | 669 / 667 (+2) | 680 / 659 (+21) | 702 / 763 | (may scroll) | (may scroll) |
| Plan tab | 988 / 667 (+321) | 992 / 659 (+333) | 1000 / 763 (+237) | 988 / 667 (+321) | 992 / 659 (+333) | 1000 / 763 (+237) | (may scroll) | (may scroll) |
| Plans for a place | 280 / 667 | 283 / 659 | 291 / 763 | 280 / 667 | 283 / 659 | 291 / 763 | (may scroll) | (may scroll) |
| Plan viewer | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | (may scroll) | (may scroll) |
| Plan viewer (active plan) | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | (may scroll) | (may scroll) |
| Onboarding: equipment | 1773 / 479 (+1294) | 1760 / 470 (+1290) | 1794 / 569 (+1225) | 1773 / 479 (+1294) | 1760 / 470 (+1290) | 1794 / 569 (+1225) | (may scroll) | (may scroll) |
| You | 2531 / 667 (+1864) | 2497 / 659 (+1838) | 2452 / 763 (+1689) | 2531 / 667 (+1864) | 2497 / 659 (+1838) | 2452 / 763 (+1689) | (may scroll) | (may scroll) |
| Run summary | 1082 / 594 (+488) | 1063 / 585 (+478) | 1121 / 687 (+434) | 1149 / 594 (+555) F | 1129 / 585 (+544) F | 1188 / 687 (+501) F | (may scroll) | (may scroll) |
| History list and calendar | 8823 / 667 (+8156) | 9042 / 659 (+8383) | 9131 / 763 (+8368) | 8847 / 667 (+8180) | 9066 / 659 (+8407) | 9155 / 763 (+8392) | (may scroll) | (may scroll) |
| Badges | 1207 / 667 (+540) | 1172 / 659 (+513) | 1065 / 763 (+302) | 1207 / 667 (+540) | 1172 / 659 (+513) | 1065 / 763 (+302) | (may scroll) | (may scroll) |
| History workout detail | 1163 / 667 (+496) | 1164 / 659 (+505) | 1167 / 763 (+404) | 1163 / 667 (+496) | 1164 / 659 (+505) | 1167 / 763 (+404) | (may scroll) | (may scroll) |
| History and records (one exercise) | 5926 / 667 (+5259) | 5938 / 659 (+5279) | 5904 / 763 (+5141) | 5926 / 667 (+5259) | 5938 / 659 (+5279) | 5904 / 763 (+5141) U | (may scroll) | (may scroll) |
| Gyms | 337 / 667 | 340 / 659 | 325 / 763 | 337 / 667 | 340 / 659 | 325 / 763 | (may scroll) | (may scroll) |
| History run detail | 840 / 667 (+173) | 821 / 659 (+162) | 858 / 763 (+95) | 840 / 667 (+173) | 821 / 659 (+162) | 858 / 763 (+95) | (may scroll) | (may scroll) |
| Plan reveal | 850 / 479 (+371) | 859 / 470 (+389) | 905 / 569 (+336) | 850 / 479 (+371) | 859 / 470 (+389) | 905 / 569 (+336) | (may scroll) | (may scroll) |
| Import review | 2067 / 667 (+1400) | 2049 / 659 (+1390) | 2032 / 763 (+1269) | 2067 / 667 (+1400) | 2049 / 659 (+1390) | 2032 / 763 (+1269) | (may scroll) | (may scroll) |
| Run records | 781 / 667 (+114) | 796 / 659 (+137) | 833 / 763 (+70) | 781 / 667 (+114) | 796 / 659 (+137) | 833 / 763 (+70) | (may scroll) | (may scroll) |
| Equipment check | 2533 / 667 (+1866) | 2485 / 659 (+1826) | 2484 / 763 (+1721) | 2533 / 667 (+1866) | 2485 / 659 (+1826) | 2484 / 763 (+1721) | (may scroll) | (may scroll) |
| Equipment weights | 335 / 667 | 336 / 659 | 347 / 763 | 335 / 667 | 336 / 659 | 347 / 763 | (may scroll) | (may scroll) |
| "What does it have?" sheet | 2376 / 433 (+1943) | 2363 / 423 (+1940) | 2365 / 523 (+1842) | 2376 / 433 (+1943) | 2363 / 423 (+1940) | 2365 / 523 (+1842) | (may scroll) | (may scroll) |
| Quick deck (second pass line) | not run | not run | not run | 1176 / 667 (+509) | 1166 / 659 (+507) | 1266 / 763 (+503) | (may scroll) | (may scroll) |

Flags:

- after, iPhone 17 Pro Max, Live run: L, at the largest text under a bar: span "/mi" ends 571 > 552
- after, iPhone 17 Pro Max, Run paused: L, at the largest text under a bar: span "/mi" ends 572 > 552
- after, iPhone 17 Pro Max, End run confirm: L, at the largest text under a bar: span "/mi" ends 572 > 552
- integ, iPhone SE, Run summary: F, p[summary-win] "Fastest 5 km 27:48, best not on the first screen (ends 658, room to 594)
- integ, iPhone 15, Run summary: F, p[summary-win] "Fastest 5 km 27:48, best not on the first screen (ends 658, room to 585)
- integ, iPhone 17 Pro Max, Run summary: F, p[summary-win] "Fastest 5 km 27:48, best not on the first screen (ends 714, room to 687)
- integ, iPhone 17 Pro Max, Live run: L, at the largest text under a bar: span "/mi" ends 571 > 552
- integ, iPhone 17 Pro Max, Run paused: L, at the largest text under a bar: span "/mi" ends 572 > 552
- integ, iPhone 17 Pro Max, End run confirm: L, at the largest text under a bar: span "/mi" ends 572 > 552


### Earlier: for the owner (FIT2, Dec 17; decided Dec 20, above)

| Screen | SE | iPhone 15 | 17 Pro Max | What is on the first screen now | Proposal |
| --- | --- | --- | --- | --- | --- |
| Onboarding: about you | 693 / 479 | 695 / 470 | 688 / 569 | name, height; Continue pinned | four optional fields (name, age, height wheel, weight ruler). Keep one scrolling page (the owner: scrolling beats more pages), or put height and weight side by side with one row wheels |
| Plan reveal | 850 / 479 | 859 / 470 | 905 / 569 | the plan, its days and Looks good | the curated plans to pick instead are a list under it: classify MAY SCROLL (first screen holds the decision) |
| New gym sheet | 687 / 497 | 689 / 487 | 671 / 587 | the five kinds of place; Add gym pinned | five kinds with a hint each, then Name, City and the unit; after a pick the whole equipment checklist joins (a list). Either accept the scroll, or the kinds as a 2 x 3 grid with the picked kind's hint under it (the hints stay, one at a time) |
| New gym sheet (from the switch) | 687 / 457 | 689 / 447 | 671 / 547 | the same | the same |
| Run summary | 1082 / 594 | 1063 / 585 | 1121 / 687 | Run saved, the route, distance, time and pace, the first record; Share card and Done pinned | already FIT1's first screen rule; the rest (more records, splits, Export GPX) below. Keep, or give it FIT1's treatment with a smaller route |
| Finish (FIT1, a rich plan day) | 717 / 542 | 698 / 532 | 815 / 632 | FIT1's first screen | owned by FIT1 (PR 32); recorded only |

### Not measured, and why

- The photo sheet on You (Change or Remove photo): it opens only with a photo saved; the audit does not seed one.
- Today's "Which days this week?", "Which days each week?" and "Leveled up this week" sheets: they open only on a Monday with a weekly schedule, for a fixed schedule without weekdays, and after an auto level up; not seeded.
- The Run tab's GPS help sheet, the share card sheet, the custom interval editor, the locked and pocket dimmed live run, and the run summary of a run too short to keep: not walked.
- The update ready banner and the startup error screen: not reachable in a test build without faking the service worker.
- Not separate screens (rows on You or inline controls): Name, Units, Backup, About, the reps picker (inline steppers on the exercise screen).

### Unsure

- The live run, paused and the End confirmation on the 17 Pro Max at the largest text: the pace unit
  "/mi" ends 19 pt under the controls. The numbers there are sized from the screen's height, and the
  130% model also scales them (a phone's text size does not), so this may be the model only. Not
  fixed (the live numbers' sizes are M2's); tests/fit-fit2.spec.ts does not assert it there.

### Before (build-fit1 at f92c26ed, which is s4-run plus FIT1)

#### MUST FIT (57)

| Screen | Why | iPhone SE | iPhone 15 | iPhone 17 Pro Max | Fits? |
| --- | --- | --- | --- | --- | --- |
| Onboarding: goal | an onboarding step: one question, Continue | 493 / 479 (+14) | 497 / 470 (+27) | 547 / 569 | no |
| Onboarding: goal (picked) | an onboarding step: one question, Continue | 493 / 479 (+14) | 497 / 470 (+27) | 553 / 569 | no |
| Discard workout? sheet | a confirmation | 234 / 241 | 236 / 243 | 238 / 245 | fits |
| Onboarding: units | an onboarding step: one question, Continue | 463 / 479 | 455 / 470 | 553 / 569 | fits |
| Onboarding: focus | an onboarding step: one question, Continue | 470 / 479 | 474 / 470 (+4) | 480 / 569 | no |
| Time budget sheet (workout) | one decision: how much time today | 269 / 277 | 272 / 280 | 276 / 284 | fits |
| Finish (FIT1, a rich plan day) | the finish summary: a glance (FIT1 owns it; recorded only) | 717 / 542 (+175) | 698 / 532 (+166) | 815 / 632 (+183) | no |
| Focus parts sheet | one decision: which parts of the area | 314 / 330 | 316 / 332 | 319 / 335 | fits |
| Onboarding: focus (picked) | an onboarding step: one question, Continue | 470 / 479 | 474 / 470 (+4) | 480 / 569 | no |
| Weight picker sheet | one decision: the weight | 387 / 403 | 393 / 409 | 408 / 424 | fits |
| Onboarding: experience | one question: a tap answers it | 550 / 569 | 513 / 529 | 646 / 665 | fits |
| Time budget sheet (Today) | one decision: how much time today | 269 / 277 | 272 / 280 | 276 / 284 | fits |
| Change day sheet | one decision: which plan day (five days) | 379 / 387 | 380 / 388 | 383 / 391 | fits |
| Edit set sheet | a short form: one set's weight, reps and type | 465 / 469 | 471 / 461 (+10) | 486 / 494 | no |
| Onboarding: days per week | one question: a tap answers it | 521 / 537 | 513 / 529 | 617 / 633 | fits |
| Finish anyway? sheet | a confirmation | 234 / 241 | 236 / 243 | 238 / 245 | fits |
| Set type sheet | one decision: the set type | 508 / 515 | 509 / 516 | 512 / 519 | fits |
| Exercise menu | one decision: what to do with this exercise | 425 / 433 | 426 / 434 | 429 / 437 | fits |
| Onboarding: schedule | an onboarding step: one question, Continue | 500 / 479 (+21) | 507 / 470 (+37) | 529 / 569 | no |
| Rest after each set (menu page) | one setting: the rest after each set | 269 / 277 | 271 / 279 | 273 / 281 | fits |
| Onboarding: schedule (same days each week) | an onboarding step: one question, Continue | 470 / 479 | 477 / 470 (+7) | 546 / 569 | no |
| Builder minutes | one decision: how long | 16 / 667 | 16 / 659 | 16 / 763 | fits |
| Builder deck | one card at a time: add or skip, the time meter, Start | 16 / 667 | 16 / 659 | 16 / 763 | fits |
| How do you load this? sheet | one decision: how the lift is loaded | 569 / 577 | 571 / 579 | 573 / 581 | fits |
| Onboarding: minutes | one question: a tap answers it | 521 / 537 | 513 / 529 | 646 / 665 | fits |
| Move sheet (review) | one decision: move up or down | 308 / 308 | 312 / 312 | 320 / 320 | fits |
| Swap sheet | one decision: the replacement (one card at a time) | 545 / 562 | 542 / 559 | 599 / 616 | fits |
| Onboarding: place | one question: a tap answers it | 521 / 537 | 513 / 529 | 617 / 633 | fits |
| Run start | one decision: the run type, then Start | 73 / 667 | 107 / 659 | 107 / 763 | fits |
| Gear for this workout sheet | a short form: the gear here today, one Done | 444 / 470 | 445 / 471 | 448 / 474 | fits |
| Run goal sheet (distance) | one decision: the distance | 148 / 171 | 149 / 240 | 152 / 243 | fits |
| Onboarding: style | one question: a tap answers it | 553 / 569 | 545 / 561 | 649 / 665 | fits |
| Run goal sheet (custom distance) | one decision: the distance on a wheel | 435 / 458 | 439 / 530 | 445 / 536 | fits |
| History (empty) | an empty state with one action | 510 / 667 | 524 / 659 | 490 / 763 | fits |
| Onboarding: cardio | an onboarding step: one question, Continue | 463 / 479 | 454 / 470 | 553 / 569 | fits |
| Run goal sheet (custom time) | one decision: the time on a wheel | 368 / 391 | 371 / 462 | 378 / 469 | fits |
| Run summary | the run's summary: a glance (the splits below may scroll) | 1082 / 594 (+488) | 1063 / 585 (+478) | 1121 / 687 (+434) | no |
| Onboarding: easy on | an onboarding step: one question, Continue | 479 / 431 (+48) | 482 / 422 (+60) | 505 / 521 | no |
| Run goal sheet (intervals) | one decision: the interval set | 356 / 380 | 363 / 421 | 379 / 437 | fits |
| Onboarding: exercises deck | one card at a time: like or skip | 520 / 524 | 510 / 514 | 610 / 614 | fits |
| Run settings sheet | a short form: auto pause and the voice, one Done | 495 / 519 | 500 / 496 (+4) P | 491 / 549 | no |
| Onboarding: about you | a short form (age, height, weight), Continue | 744 / 479 (+265) | 746 / 470 (+276) | 688 / 569 (+119) | no |
| Before your first run sheet | a one time explainer with one Got it | 487 / 510 L | 467 / 558 L | 474 / 565 | fits |
| Run countdown | a full screen 3 2 1 | 667 / 667 | 625 / 659 | 729 / 763 | fits |
| Plan reveal | the plan's summary and one decision: Looks good | 858 / 479 (+379) | 867 / 470 (+397) | 905 / 569 (+336) | no |
| New gym sheet | a short form (kind of place, name, city, unit) with one Add | 687 / 497 (+190) | 689 / 487 (+202) | 671 / 587 (+84) | no |
| Auto level up sheet | one decision: turn it on or not | 431 / 442 | 434 / 445 | 419 / 430 | fits |
| Gym detail | a short form about one gym (name, city, unit, equipment and weights links) | 766 / 667 (+99) | 748 / 659 (+89) | 750 / 763 | no |
| Report a problem sheet | a short form with one Send | 495 / 503 | 499 / 507 | 506 / 514 | fits |
| Load error (History) | one message and Try again | 347 / 667 | 353 / 659 | 364 / 763 | fits |
| Live run | a glance: the numbers and Pause, hold to End | 0 / 667 | 0 / 659 | 0 / 763 L | fits |
| Load error (Today) | one message and Try again | 476 / 667 | 459 / 659 | 471 / 763 | fits |
| Run paused | a glance and one decision: Resume or End | 0 / 667 | 0 / 659 | 0 / 763 L | fits |
| End run confirm | a confirmation: End or Cancel | 0 / 667 | 0 / 659 | 0 / 763 L | fits |
| Gym switch sheet | one decision: which gym (three saved gyms) | 390 / 398 | 382 / 390 | 374 / 382 | fits |
| Restore backup sheet | a confirmation: merge or replace | 347 / 384 | 348 / 385 | 331 / 368 | fits |
| New gym sheet (from the switch) | the same short form inside the gym sheet | 687 / 457 (+230) | 689 / 447 (+242) | 671 / 547 (+124) | no |

#### MAY SCROLL (28)

| Screen | Why | iPhone SE | iPhone 15 | iPhone 17 Pro Max | Fits? |
| --- | --- | --- | --- | --- | --- |
| Today (new user) | the home page: the day card with Start on the first screen, the week, coach notes and Quick under it (a feed that grows) | 689 / 667 (+22) | 695 / 659 (+36) | 709 / 763 | (may scroll) |
| Add exercise picker | the whole exercise catalog to search: a long list | 4639 / 601 (+4038) | 4634 / 593 (+4041) | 4630 / 697 (+3933) | (may scroll) |
| Workout day list | the day's exercises (a list that grows with the plan); Start next is pinned | 1625 / 611 (+1014) | 1638 / 603 (+1035) | 1626 / 707 (+919) | (may scroll) |
| Exercise screen (first view) | the logger: name, weight, the current set and Log set on the first screen; the set rows grow with the plan and How to sits below (the owner: fine to scroll) | 644 / 535 (+109) | 643 / 525 (+118) | 653 / 625 (+28) | (may scroll) |
| Today (mid plan) | the home page: the day card with Start on the first screen, the week, coach notes and Quick under it (a feed that grows) | 1428 / 667 (+761) | 1417 / 659 (+758) | 1471 / 763 (+708) | (may scroll) |
| Exercise screen (resting) | the logger with the rest clock: the next set and Log set on the first screen; set rows and How to below | 644 / 471 (+173) | 643 / 461 (+182) | 653 / 561 (+92) | (may scroll) |
| Day preview (deck) | the plan day as Quick's deck, the review list under it by design (PLAN Q5); the card and Start on the first screen | 655 / 667 | 647 / 659 | 751 / 763 | (may scroll) |
| Quick target pick | a menu of Your plan and eight targets, each with its fact line (the time chips above): a list | 1213 / 667 (+546) | 1196 / 659 (+537) | 1198 / 763 (+435) | (may scroll) |
| Today (workout in progress) | the home page: the day card with Start on the first screen, the week, coach notes and Quick under it (a feed that grows) | 669 / 667 (+2) | 680 / 659 (+21) | 702 / 763 | (may scroll) |
| Plan tab | every plan and place: a catalog | 988 / 667 (+321) | 992 / 659 (+333) | 1000 / 763 (+237) | (may scroll) |
| Add an exercise sheet (review) | the exercises that fit: a list | 4193 / 601 (+3592) | 4194 / 593 (+3601) | 4177 / 697 (+3480) | (may scroll) |
| Onboarding: equipment | the whole equipment checklist (30+ items in groups): a list; Continue is pinned | 1802 / 479 (+1323) | 1790 / 470 (+1320) | 1794 / 569 (+1225) | (may scroll) |
| Plans for a place | the plans of one place: a catalog | 280 / 667 | 283 / 659 | 291 / 763 | (may scroll) |
| Plan viewer | every day and exercise of a plan: a reference; Use this plan is pinned | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | (may scroll) |
| Plan viewer (active plan) | the active plan's days and coach tips: a reference | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | (may scroll) |
| You | the settings list (name, level, badges, gyms, units, rest, coach, data, help, about): a reference page | 2587 / 667 (+1920) | 2553 / 659 (+1894) | 2452 / 763 (+1689) | (may scroll) |
| History list and calendar | every finished workout and run: a long list | 8823 / 667 (+8156) | 9042 / 659 (+8383) | 9131 / 763 (+8368) | (may scroll) |
| Badges | the badge grid: a list or reference page: it grows with what is saved | 1207 / 667 (+540) | 1172 / 659 (+513) | 1065 / 763 (+302) | (may scroll) |
| History workout detail | every set of one workout: a list | 1163 / 667 (+496) | 1164 / 659 (+505) | 1167 / 763 (+404) | (may scroll) |
| Gyms | every saved gym: a list or reference page: it grows with what is saved | 337 / 667 | 340 / 659 | 325 / 763 | (may scroll) |
| History and records (one exercise) | one lift's records, charts and every session: a reference | 5926 / 667 (+5259) | 5938 / 659 (+5279) | 5904 / 763 (+5141) | (may scroll) |
| History run detail | one run's route, splits and records: a reference | 840 / 667 (+173) | 821 / 659 (+162) | 858 / 763 (+95) | (may scroll) |
| Run records | every run record and the heatmap: a reference | 781 / 667 (+114) | 796 / 659 (+137) | 833 / 763 (+70) | (may scroll) |
| Equipment check | the whole equipment checklist (30+ items) and the dumbbell rack | 2533 / 667 (+1866) | 2485 / 659 (+1826) | 2484 / 763 (+1721) | (may scroll) |
| Equipment weights | every bar and machine weight of the gym: a list or reference page: it grows with what is saved | 343 / 667 | 344 / 659 | 347 / 763 | (may scroll) |
| Import review | every imported exercise and set to check: a list or reference page: it grows with what is saved | 2067 / 667 (+1400) | 2049 / 659 (+1390) | 2032 / 763 (+1269) | (may scroll) |
| "What does it have?" sheet | the gym's whole equipment list to check (30+ items); Looks right stays pinned | 2376 / 433 (+1943) | 2363 / 423 (+1940) | 2365 / 523 (+1842) | (may scroll) |
| Quick deck and review | one card at a time, the review list (every move, to reorder or remove) under it by design (PLAN Q5); the card and Start on the first screen | 1171 / 667 (+504) | 1161 / 659 (+502) | 1261 / 763 (+498) | (may scroll) |

Flags:

- before, iPhone SE, Before your first run sheet: L, at the largest text under a bar: button[pocket-go] "Got it" ends 718 > 667; span "Got it" ends 702 > 667
- before, iPhone 15, Run settings sheet: P, the primary button[run-settings-done] "Done" ends 613 below 609
- before, iPhone 15, Before your first run sheet: L, at the largest text under a bar: button[pocket-go] "Got it" ends 703 > 659; span "Got it" ends 687 > 659
- before, iPhone 17 Pro Max, Live run: L, at the largest text under a bar: span "/mi" ends 571 > 552
- before, iPhone 17 Pro Max, Run paused: L, at the largest text under a bar: span "/mi" ends 572 > 552
- before, iPhone 17 Pro Max, End run confirm: L, at the largest text under a bar: span "/mi" ends 572 > 552


### After (branch build-fit2), before and after side by side

Each cell: content / visible height (+ what scrolls), P primary not shown, U under a bar, L under a bar at the largest text.

#### MUST FIT (57)

| Screen | iPhone SE before | iPhone 15 before | iPhone 17 Pro Max before | iPhone SE after | iPhone 15 after | iPhone 17 Pro Max after | before | after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Onboarding: goal | 493 / 479 (+14) | 497 / 470 (+27) | 547 / 569 | 479 / 479 | 470 / 470 | 547 / 569 | no | fits |
| Onboarding: goal (picked) | 493 / 479 (+14) | 497 / 470 (+27) | 553 / 569 | 479 / 479 | 470 / 470 | 553 / 569 | no | fits |
| Discard workout? sheet | 234 / 241 | 236 / 243 | 238 / 245 | 234 / 241 | 236 / 243 | 238 / 245 | fits | fits |
| Onboarding: units | 463 / 479 | 455 / 470 | 553 / 569 | 479 / 479 | 470 / 470 | 553 / 569 | fits | fits |
| Onboarding: focus | 470 / 479 | 474 / 470 (+4) | 480 / 569 | 445 / 479 | 448 / 470 | 480 / 569 | no | fits |
| Time budget sheet (workout) | 269 / 277 | 272 / 280 | 276 / 284 | 269 / 277 | 272 / 280 | 276 / 284 | fits | fits |
| Finish (FIT1, a rich plan day) | 717 / 542 (+175) | 698 / 532 (+166) | 815 / 632 (+183) | 717 / 542 (+175) | 698 / 532 (+166) | 815 / 632 (+183) | no | no |
| Focus parts sheet | 314 / 330 | 316 / 332 | 319 / 335 | 314 / 330 | 316 / 332 | 319 / 335 | fits | fits |
| Onboarding: focus (picked) | 470 / 479 | 474 / 470 (+4) | 480 / 569 | 445 / 479 | 448 / 470 | 480 / 569 | no | fits |
| Weight picker sheet | 387 / 403 | 393 / 409 | 408 / 424 | 375 / 391 | 381 / 397 | 408 / 424 | fits | fits |
| Onboarding: experience | 550 / 569 | 513 / 529 | 646 / 665 | 566 / 569 | 558 / 561 | 646 / 665 | fits | fits |
| Time budget sheet (Today) | 269 / 277 | 272 / 280 | 276 / 284 | 269 / 277 | 272 / 280 | 276 / 284 | fits | fits |
| Change day sheet | 379 / 387 | 380 / 388 | 383 / 391 | 379 / 387 | 380 / 388 | 383 / 391 | fits | fits |
| Edit set sheet | 465 / 469 | 471 / 461 (+10) | 486 / 494 | 453 / 461 | 459 / 461 | 486 / 494 | no | fits |
| Onboarding: days per week | 521 / 537 | 513 / 529 | 617 / 633 | 537 / 537 | 529 / 529 | 617 / 633 | fits | fits |
| Finish anyway? sheet | 234 / 241 | 236 / 243 | 238 / 245 | 234 / 241 | 236 / 243 | 238 / 245 | fits | fits |
| Set type sheet | 508 / 515 | 509 / 516 | 512 / 519 | 508 / 515 | 509 / 516 | 512 / 519 | fits | fits |
| Exercise menu | 425 / 433 | 426 / 434 | 429 / 437 | 425 / 433 | 426 / 434 | 429 / 437 | fits | fits |
| Onboarding: schedule | 500 / 479 (+21) | 507 / 470 (+37) | 529 / 569 | 463 / 479 | 469 / 470 | 529 / 569 | no | fits |
| Rest after each set (menu page) | 269 / 277 | 271 / 279 | 273 / 281 | 269 / 277 | 271 / 279 | 273 / 281 | fits | fits |
| Onboarding: schedule (same days each week) | 470 / 479 | 477 / 470 (+7) | 546 / 569 | 472 / 479 | 463 / 470 | 546 / 569 | no | fits |
| Builder minutes | 16 / 667 | 16 / 659 | 16 / 763 | 16 / 667 | 16 / 659 | 16 / 763 | fits | fits |
| Builder deck | 16 / 667 | 16 / 659 | 16 / 763 | 16 / 667 | 16 / 659 | 16 / 763 | fits | fits |
| How do you load this? sheet | 569 / 577 | 571 / 579 | 573 / 581 | 569 / 577 | 571 / 579 | 573 / 581 | fits | fits |
| Onboarding: minutes | 521 / 537 | 513 / 529 | 646 / 665 | 566 / 569 | 558 / 561 | 646 / 665 | fits | fits |
| Move sheet (review) | 308 / 308 | 312 / 312 | 320 / 320 | 308 / 308 | 312 / 312 | 320 / 320 | fits | fits |
| Swap sheet | 545 / 562 | 542 / 559 | 599 / 616 | 545 / 562 | 542 / 559 | 599 / 616 | fits | fits |
| Onboarding: place | 521 / 537 | 513 / 529 | 617 / 633 | 537 / 537 | 529 / 529 | 617 / 633 | fits | fits |
| Run start | 73 / 667 | 107 / 659 | 107 / 763 | 73 / 667 | 107 / 659 | 107 / 763 | fits | fits |
| Gear for this workout sheet | 444 / 470 | 445 / 471 | 448 / 474 | 444 / 470 | 445 / 471 | 448 / 474 | fits | fits |
| Run goal sheet (distance) | 148 / 171 | 149 / 240 | 152 / 243 | 144 / 167 | 145 / 202 | 152 / 209 | fits | fits |
| Onboarding: style | 553 / 569 | 545 / 561 | 649 / 665 | 569 / 569 | 561 / 561 | 649 / 665 | fits | fits |
| Run goal sheet (custom distance) | 435 / 458 | 439 / 530 | 445 / 536 | 427 / 450 | 431 / 488 | 445 / 502 | fits | fits |
| History (empty) | 510 / 667 | 524 / 659 | 490 / 763 | 510 / 667 | 524 / 659 | 490 / 763 | fits | fits |
| Onboarding: cardio | 463 / 479 | 454 / 470 | 553 / 569 | 479 / 479 | 470 / 470 | 553 / 569 | fits | fits |
| Run goal sheet (custom time) | 368 / 391 | 371 / 462 | 378 / 469 | 360 / 383 | 363 / 420 | 378 / 435 | fits | fits |
| Run summary | 1082 / 594 (+488) | 1063 / 585 (+478) | 1121 / 687 (+434) | 1082 / 594 (+488) | 1063 / 585 (+478) | 1121 / 687 (+434) | no | no |
| Onboarding: easy on | 479 / 431 (+48) | 482 / 422 (+60) | 505 / 521 | 431 / 431 | 422 / 422 | 505 / 521 | no | fits |
| Run goal sheet (intervals) | 356 / 380 | 363 / 421 | 379 / 437 | 352 / 376 | 359 / 383 | 379 / 403 | fits | fits |
| Onboarding: exercises deck | 520 / 524 | 510 / 514 | 610 / 614 | 524 / 524 | 514 / 514 | 610 / 614 | fits | fits |
| Run settings sheet | 495 / 519 | 500 / 496 (+4) P | 491 / 549 | 479 / 503 | 484 / 496 | 491 / 515 | no | fits |
| Onboarding: about you | 744 / 479 (+265) | 746 / 470 (+276) | 688 / 569 (+119) | 693 / 479 (+214) | 695 / 470 (+225) | 688 / 569 (+119) | no | no |
| Before your first run sheet | 487 / 510 L | 467 / 558 L | 474 / 565 | 422 / 446 | 402 / 426 | 429 / 453 | fits | fits |
| Run countdown | 667 / 667 | 625 / 659 | 729 / 763 | 667 / 667 | 625 / 659 | 729 / 763 | fits | fits |
| Plan reveal | 858 / 479 (+379) | 867 / 470 (+397) | 905 / 569 (+336) | 850 / 479 (+371) | 859 / 470 (+389) | 905 / 569 (+336) | no | no |
| New gym sheet | 687 / 497 (+190) | 689 / 487 (+202) | 671 / 587 (+84) | 687 / 497 (+190) | 689 / 487 (+202) | 671 / 587 (+84) | no | no |
| Auto level up sheet | 431 / 442 | 434 / 445 | 419 / 430 | 431 / 442 | 434 / 445 | 419 / 430 | fits | fits |
| Gym detail | 766 / 667 (+99) | 748 / 659 (+89) | 750 / 763 | 652 / 667 | 634 / 659 | 661 / 763 | no | fits |
| Report a problem sheet | 495 / 503 | 499 / 507 | 506 / 514 | 495 / 503 | 499 / 507 | 506 / 514 | fits | fits |
| Load error (History) | 347 / 667 | 353 / 659 | 364 / 763 | 347 / 667 | 353 / 659 | 364 / 763 | fits | fits |
| Live run | 0 / 667 | 0 / 659 | 0 / 763 L | 0 / 667 | 0 / 659 | 0 / 763 L | fits | fits |
| Load error (Today) | 476 / 667 | 459 / 659 | 471 / 763 | 476 / 667 | 459 / 659 | 471 / 763 | fits | fits |
| Run paused | 0 / 667 | 0 / 659 | 0 / 763 L | 0 / 667 | 0 / 659 | 0 / 763 L | fits | fits |
| End run confirm | 0 / 667 | 0 / 659 | 0 / 763 L | 0 / 667 | 0 / 659 | 0 / 763 L | fits | fits |
| Gym switch sheet | 390 / 398 | 382 / 390 | 374 / 382 | 390 / 398 | 382 / 390 | 374 / 382 | fits | fits |
| Restore backup sheet | 347 / 384 | 348 / 385 | 331 / 368 | 347 / 384 | 348 / 385 | 331 / 368 | fits | fits |
| New gym sheet (from the switch) | 687 / 457 (+230) | 689 / 447 (+242) | 671 / 547 (+124) | 687 / 457 (+230) | 689 / 447 (+242) | 671 / 547 (+124) | no | no |

#### MAY SCROLL (28)

| Screen | iPhone SE before | iPhone 15 before | iPhone 17 Pro Max before | iPhone SE after | iPhone 15 after | iPhone 17 Pro Max after | before | after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Today (new user) | 689 / 667 (+22) | 695 / 659 (+36) | 709 / 763 | 689 / 667 (+22) | 695 / 659 (+36) | 709 / 763 | (may scroll) | (may scroll) |
| Add exercise picker | 4639 / 601 (+4038) | 4634 / 593 (+4041) | 4630 / 697 (+3933) | 4639 / 601 (+4038) | 4634 / 593 (+4041) | 4630 / 697 (+3933) | (may scroll) | (may scroll) |
| Workout day list | 1625 / 611 (+1014) | 1638 / 603 (+1035) | 1626 / 707 (+919) | 1625 / 611 (+1014) | 1638 / 603 (+1035) | 1626 / 707 (+919) | (may scroll) | (may scroll) |
| Exercise screen (first view) | 644 / 535 (+109) | 643 / 525 (+118) | 653 / 625 (+28) | 644 / 535 (+109) | 643 / 525 (+118) | 653 / 625 (+28) | (may scroll) | (may scroll) |
| Today (mid plan) | 1428 / 667 (+761) | 1417 / 659 (+758) | 1471 / 763 (+708) | 1428 / 667 (+761) | 1417 / 659 (+758) | 1471 / 763 (+708) | (may scroll) | (may scroll) |
| Exercise screen (resting) | 644 / 471 (+173) | 643 / 461 (+182) | 653 / 561 (+92) | 644 / 471 (+173) | 643 / 461 (+182) | 653 / 561 (+92) | (may scroll) | (may scroll) |
| Day preview (deck) | 655 / 667 | 647 / 659 | 751 / 763 | 655 / 667 | 647 / 659 | 751 / 763 | (may scroll) | (may scroll) |
| Quick target pick | 1213 / 667 (+546) | 1196 / 659 (+537) | 1198 / 763 (+435) | 1213 / 667 (+546) | 1196 / 659 (+537) | 1198 / 763 (+435) | (may scroll) | (may scroll) |
| Today (workout in progress) | 669 / 667 (+2) | 680 / 659 (+21) | 702 / 763 | 669 / 667 (+2) | 680 / 659 (+21) | 702 / 763 | (may scroll) | (may scroll) |
| Plan tab | 988 / 667 (+321) | 992 / 659 (+333) | 1000 / 763 (+237) | 988 / 667 (+321) | 992 / 659 (+333) | 1000 / 763 (+237) | (may scroll) | (may scroll) |
| Add an exercise sheet (review) | 4193 / 601 (+3592) | 4194 / 593 (+3601) | 4177 / 697 (+3480) | 4193 / 601 (+3592) | 4194 / 593 (+3601) | 4177 / 697 (+3480) | (may scroll) | (may scroll) |
| Onboarding: equipment | 1802 / 479 (+1323) | 1790 / 470 (+1320) | 1794 / 569 (+1225) | 1773 / 479 (+1294) | 1760 / 470 (+1290) | 1794 / 569 (+1225) | (may scroll) | (may scroll) |
| Plans for a place | 280 / 667 | 283 / 659 | 291 / 763 | 280 / 667 | 283 / 659 | 291 / 763 | (may scroll) | (may scroll) |
| Plan viewer | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | (may scroll) | (may scroll) |
| Plan viewer (active plan) | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | (may scroll) | (may scroll) |
| You | 2587 / 667 (+1920) | 2553 / 659 (+1894) | 2452 / 763 (+1689) | 2531 / 667 (+1864) | 2497 / 659 (+1838) | 2452 / 763 (+1689) | (may scroll) | (may scroll) |
| History list and calendar | 8823 / 667 (+8156) | 9042 / 659 (+8383) | 9131 / 763 (+8368) | 8823 / 667 (+8156) | 9042 / 659 (+8383) | 9131 / 763 (+8368) | (may scroll) | (may scroll) |
| Badges | 1207 / 667 (+540) | 1172 / 659 (+513) | 1065 / 763 (+302) | 1207 / 667 (+540) | 1172 / 659 (+513) | 1065 / 763 (+302) | (may scroll) | (may scroll) |
| History workout detail | 1163 / 667 (+496) | 1164 / 659 (+505) | 1167 / 763 (+404) | 1163 / 667 (+496) | 1164 / 659 (+505) | 1167 / 763 (+404) | (may scroll) | (may scroll) |
| Gyms | 337 / 667 | 340 / 659 | 325 / 763 | 337 / 667 | 340 / 659 | 325 / 763 | (may scroll) | (may scroll) |
| History and records (one exercise) | 5926 / 667 (+5259) | 5938 / 659 (+5279) | 5904 / 763 (+5141) | 5926 / 667 (+5259) | 5938 / 659 (+5279) | 5904 / 763 (+5141) | (may scroll) | (may scroll) |
| History run detail | 840 / 667 (+173) | 821 / 659 (+162) | 858 / 763 (+95) | 840 / 667 (+173) | 821 / 659 (+162) | 858 / 763 (+95) | (may scroll) | (may scroll) |
| Run records | 781 / 667 (+114) | 796 / 659 (+137) | 833 / 763 (+70) | 781 / 667 (+114) | 796 / 659 (+137) | 833 / 763 (+70) | (may scroll) | (may scroll) |
| Equipment check | 2533 / 667 (+1866) | 2485 / 659 (+1826) | 2484 / 763 (+1721) | 2533 / 667 (+1866) | 2485 / 659 (+1826) | 2484 / 763 (+1721) | (may scroll) | (may scroll) |
| Equipment weights | 343 / 667 | 344 / 659 | 347 / 763 | 335 / 667 | 336 / 659 | 347 / 763 | (may scroll) | (may scroll) |
| Import review | 2067 / 667 (+1400) | 2049 / 659 (+1390) | 2032 / 763 (+1269) | 2067 / 667 (+1400) | 2049 / 659 (+1390) | 2032 / 763 (+1269) | (may scroll) | (may scroll) |
| "What does it have?" sheet | 2376 / 433 (+1943) | 2363 / 423 (+1940) | 2365 / 523 (+1842) | 2376 / 433 (+1943) | 2363 / 423 (+1940) | 2365 / 523 (+1842) | (may scroll) | (may scroll) |
| Quick deck and review | 1171 / 667 (+504) | 1161 / 659 (+502) | 1261 / 763 (+498) | 1171 / 667 (+504) | 1161 / 659 (+502) | 1261 / 763 (+498) | (may scroll) | (may scroll) |

Flags:

- before, iPhone SE, Before your first run sheet: L, at the largest text under a bar: button[pocket-go] "Got it" ends 718 > 667; span "Got it" ends 702 > 667
- before, iPhone 15, Run settings sheet: P, the primary button[run-settings-done] "Done" ends 613 below 609
- before, iPhone 15, Before your first run sheet: L, at the largest text under a bar: button[pocket-go] "Got it" ends 703 > 659; span "Got it" ends 687 > 659
- before, iPhone 17 Pro Max, Live run: L, at the largest text under a bar: span "/mi" ends 571 > 552
- before, iPhone 17 Pro Max, Run paused: L, at the largest text under a bar: span "/mi" ends 572 > 552
- before, iPhone 17 Pro Max, End run confirm: L, at the largest text under a bar: span "/mi" ends 572 > 552
- after, iPhone 17 Pro Max, Live run: L, at the largest text under a bar: span "/mi" ends 571 > 552
- after, iPhone 17 Pro Max, Run paused: L, at the largest text under a bar: span "/mi" ends 572 > 552
- after, iPhone 17 Pro Max, End run confirm: L, at the largest text under a bar: span "/mi" ends 572 > 552

