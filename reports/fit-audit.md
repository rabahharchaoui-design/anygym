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

## Every screen (PLAN FIT2, FIT-ALL)

G, Dec 17 1:15 and 1:17 AM: every glance or one decision screen (summaries, confirmations, onboarding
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

### Before (build-fit1 at f92c26ed, which is s4-run plus FIT1)

#### MUST FIT (57)

| Screen | Why | iPhone SE | iPhone 15 | iPhone 17 Pro Max | Fits? |
| --- | --- | --- | --- | --- | --- |
| Onboarding: goal | an onboarding step: one question, Continue | 509 / 479 (+30) | 513 / 470 (+43) | 563 / 569 | no |
| Onboarding: goal (picked) | an onboarding step: one question, Continue | 509 / 479 (+30) | 513 / 470 (+43) | 569 / 569 | no |
| Discard workout? sheet | a confirmation | 234 / 241 | 236 / 243 | 238 / 245 | fits |
| Onboarding: units | an onboarding step: one question, Continue | 479 / 479 | 471 / 470 | 569 / 569 | fits |
| Onboarding: focus | an onboarding step: one question, Continue | 486 / 479 (+7) | 490 / 470 (+20) | 496 / 569 | no |
| Focus parts sheet | one decision: which parts of the area | 314 / 330 | 316 / 332 | 319 / 335 | fits |
| Time budget sheet (workout) | one decision: how much time today | 269 / 277 | 272 / 280 | 276 / 284 | fits |
| Finish (FIT1, a rich plan day) | the finish summary: a glance (FIT1 owns it; recorded only) | 717 / 542 (+175) | 698 / 532 (+166) | 815 / 632 (+183) | no |
| Onboarding: focus (picked) | an onboarding step: one question, Continue | 486 / 479 (+7) | 490 / 470 (+20) | 496 / 569 | no |
| Onboarding: experience | one question: a tap answers it | 566 / 569 | 529 / 529 | 662 / 665 | fits |
| Time budget sheet (Today) | one decision: how much time today | 269 / 277 | 272 / 280 | 276 / 284 | fits |
| Weight picker sheet | one decision: the weight | 387 / 403 L | 393 / 409 L | 408 / 424 L | fits |
| Onboarding: days per week | one question: a tap answers it | 537 / 537 | 529 / 529 | 633 / 633 | fits |
| Change day sheet | one decision: which plan day (five days) | 379 / 387 | 380 / 388 | 383 / 391 | fits |
| Edit set sheet | a short form: one set's weight, reps and type | 465 / 469 L | 471 / 461 (+10) L | 486 / 494 L | no |
| Onboarding: schedule | an onboarding step: one question, Continue | 516 / 479 (+37) | 523 / 470 (+53) | 545 / 569 | no |
| Finish anyway? sheet | a confirmation | 234 / 241 | 236 / 243 | 238 / 245 | fits |
| Set type sheet | one decision: the set type | 508 / 515 | 509 / 516 | 512 / 519 | fits |
| Builder minutes | one decision: how long | 73 / 667 | 73 / 659 | 73 / 763 | fits |
| Onboarding: schedule (same days each week) | an onboarding step: one question, Continue | 486 / 479 (+7) | 493 / 470 (+23) | 562 / 569 | no |
| Move sheet (review) | one decision: move up or down | 308 / 308 | 312 / 312 | 320 / 320 | fits |
| Builder deck | one card at a time: add or skip, the time meter, Start | 73 / 667 | 73 / 659 | 73 / 763 | fits |
| Exercise menu | one decision: what to do with this exercise | 425 / 433 | 426 / 434 | 429 / 437 | fits |
| Onboarding: minutes | one question: a tap answers it | 537 / 537 | 529 / 529 | 662 / 665 | fits |
| Rest after each set (menu page) | one setting: the rest after each set | 269 / 277 | 271 / 279 | 273 / 281 | fits |
| Gear for this workout sheet | a short form: the gear here today, one Done | 444 / 470 | 445 / 471 | 448 / 474 | fits |
| Onboarding: place | one question: a tap answers it | 537 / 537 | 529 / 529 | 633 / 633 | fits |
| How do you load this? sheet | one decision: how the lift is loaded | 569 / 577 | 571 / 579 | 573 / 581 | fits |
| Run start | one decision: the run type, then Start | 73 / 667 | 107 / 659 L | 107 / 763 | fits |
| Onboarding: style | one question: a tap answers it | 569 / 569 | 561 / 561 | 665 / 665 | fits |
| Swap sheet | one decision: the replacement (one card at a time) | 545 / 562 | 542 / 559 | 599 / 616 | fits |
| Run goal sheet (distance) | one decision: the distance | 148 / 171 | 183 / 240 | 186 / 243 | fits |
| Onboarding: cardio | an onboarding step: one question, Continue | 479 / 479 | 470 / 470 | 569 / 569 | fits |
| History (empty) | an empty state with one action | 510 / 667 | 524 / 659 | 490 / 763 | fits |
| Run goal sheet (custom distance) | one decision: the distance on a wheel | 435 / 458 | 473 / 530 | 479 / 536 | fits |
| Onboarding: easy on | an onboarding step: one question, Continue | 495 / 431 (+64) | 498 / 422 (+76) | 521 / 521 | no |
| Run summary | the run's summary: a glance (the splits below may scroll) | 1114 / 594 (+520) | 1095 / 585 (+510) | 1153 / 687 (+466) | no |
| Onboarding: exercises deck | one card at a time: like or skip | 524 / 524 | 514 / 514 | 614 / 614 | fits |
| Run goal sheet (custom time) | one decision: the time on a wheel | 368 / 391 | 405 / 462 | 412 / 469 | fits |
| Onboarding: about you | a short form (age, height, weight), Continue | 760 / 479 (+281) | 762 / 470 (+292) | 704 / 569 (+135) | no |
| Run goal sheet (intervals) | one decision: the interval set | 356 / 380 | 363 / 421 | 379 / 437 | fits |
| Plan reveal | the plan's summary and one decision: Looks good | 874 / 479 (+395) | 883 / 470 (+413) | 921 / 569 (+352) | no |
| New gym sheet | a short form (kind of place, name, city, unit) with one Add | 687 / 497 (+190) | 689 / 487 (+202) | 671 / 587 (+84) | no |
| Load error (History) | one message and Try again | 347 / 667 | 353 / 659 | 364 / 763 | fits |
| Run settings sheet | a short form: auto pause and the voice, one Done | 495 / 519 | 500 / 496 (+4) P | 491 / 549 | no |
| Auto level up sheet | one decision: turn it on or not | 431 / 442 | 434 / 445 | 419 / 430 | fits |
| Gym detail | a short form about one gym (name, city, unit, equipment and weights links) | 823 / 667 (+156) | 805 / 659 (+146) | 807 / 763 (+44) | no |
| Load error (Today) | one message and Try again | 476 / 667 | 459 / 659 | 471 / 763 | fits |
| Before your first run sheet | a one time explainer with one Got it | 487 / 510 L | 501 / 558 L | 508 / 565 | fits |
| Report a problem sheet | a short form with one Send | 495 / 503 | 499 / 507 | 506 / 514 | fits |
| Run countdown | a full screen 3 2 1 | 667 / 667 | 659 / 659 | 763 / 763 | fits |
| Gym switch sheet | one decision: which gym (three saved gyms) | 390 / 398 | 382 / 390 | 374 / 382 | fits |
| Restore backup sheet | a confirmation: merge or replace | 347 / 384 | 348 / 385 | 331 / 368 | fits |
| New gym sheet (from the switch) | the same short form inside the gym sheet | 687 / 457 (+230) | 689 / 447 (+242) | 671 / 547 (+124) | no |
| Live run | a glance: the numbers and Pause, hold to End | 0 / 667 | 0 / 659 | 0 / 763 L | fits |
| Run paused | a glance and one decision: Resume or End | 0 / 667 | 0 / 659 | 0 / 763 L | fits |
| End run confirm | a confirmation: End or Cancel | 0 / 667 | 0 / 659 | 0 / 763 L | fits |

#### MAY SCROLL (29)

| Screen | Why | iPhone SE | iPhone 15 | iPhone 17 Pro Max | Fits? |
| --- | --- | --- | --- | --- | --- |
| Today (new user) | the home page: the day card with Start on the first screen, the week, coach notes and Quick under it (a feed that grows) | 689 / 667 (+22) | 695 / 659 (+36) | 709 / 763 | (may scroll) |
| Add exercise picker | the whole exercise catalog to search: a long list | 4639 / 601 (+4038) | 4634 / 593 (+4041) | 4630 / 697 (+3933) | (may scroll) |
| Workout day list | the day's exercises (a list that grows with the plan); Start next is pinned | 1681 / 611 (+1070) | 1694 / 603 (+1091) | 1682 / 707 (+975) | (may scroll) |
| Today (mid plan) | the home page: the day card with Start on the first screen, the week, coach notes and Quick under it (a feed that grows) | 1428 / 667 (+761) | 1417 / 659 (+758) | 1471 / 763 (+708) | (may scroll) |
| Exercise screen (first view) | the logger: name, weight, the current set and Log set on the first screen; the set rows grow with the plan and How to sits below (G: fine to scroll) | 644 / 535 (+109) | 643 / 525 (+118) | 653 / 625 (+28) | (may scroll) |
| Exercise screen (resting) | the logger with the rest clock: the next set and Log set on the first screen; set rows and How to below | 644 / 471 (+173) | 643 / 461 (+182) | 653 / 561 (+92) | (may scroll) |
| Quick target pick | a menu of Your plan and eight targets, each with its fact line (the time chips above): a list | 1270 / 667 (+603) | 1253 / 659 (+594) | 1255 / 763 (+492) | (may scroll) |
| Quick deck | one card at a time with the review list under it by design (PLAN Q5); the card and Start on the first screen | 1171 / 667 (+504) | 1161 / 659 (+502) | 1261 / 763 (+498) | (may scroll) |
| Day preview (deck) | the plan day as Quick's deck, the review list under it by design (PLAN Q5); the card and Start on the first screen | 655 / 667 | 647 / 659 | 751 / 763 | (may scroll) |
| Quick review | every move of the workout in order, to reorder or remove: a list; Start is pinned | 1171 / 667 (+504) | 1161 / 659 (+502) | 1261 / 763 (+498) | (may scroll) |
| Add an exercise sheet (review) | the exercises that fit: a list | 4193 / 601 (+3592) | 4194 / 593 (+3601) | 4177 / 697 (+3480) | (may scroll) |
| Today (workout in progress) | the home page: the day card with Start on the first screen, the week, coach notes and Quick under it (a feed that grows) | 669 / 667 (+2) | 680 / 659 (+21) | 702 / 763 | (may scroll) |
| Plan tab | every plan and place: a catalog | 988 / 667 (+321) | 992 / 659 (+333) | 1000 / 763 (+237) | (may scroll) |
| Plans for a place | the plans of one place: a catalog | 337 / 667 | 340 / 659 | 348 / 763 | (may scroll) |
| Onboarding: equipment | the whole equipment checklist (30+ items in groups): a list; Continue is pinned | 1818 / 479 (+1339) | 1806 / 470 (+1336) | 1810 / 569 (+1241) | (may scroll) |
| Plan viewer | every day and exercise of a plan: a reference; Use this plan is pinned | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | (may scroll) |
| Plan viewer (active plan) | the active plan's days and coach tips: a reference | 6147 / 667 (+5480) | 6127 / 659 (+5468) | 6159 / 763 (+5396) | (may scroll) |
| You | the settings list (name, level, badges, gyms, units, rest, coach, data, help, about): a reference page | 2587 / 667 (+1920) | 2553 / 659 (+1894) | 2452 / 763 (+1689) | (may scroll) |
| History list and calendar | every finished workout and run: a long list | 8823 / 667 (+8156) | 9042 / 659 (+8383) | 9131 / 763 (+8368) | (may scroll) |
| Badges | the badge grid: a list or reference page: it grows with what is saved | 1264 / 667 (+597) | 1229 / 659 (+570) | 1122 / 763 (+359) | (may scroll) |
| Gyms | every saved gym: a list or reference page: it grows with what is saved | 394 / 667 | 397 / 659 | 382 / 763 | (may scroll) |
| History workout detail | every set of one workout: a list | 1163 / 667 (+496) | 1164 / 659 (+505) | 1167 / 763 (+404) | (may scroll) |
| History and records (one exercise) | one lift's records, charts and every session: a reference | 5926 / 667 (+5259) | 5938 / 659 (+5279) | 5904 / 763 (+5141) | (may scroll) |
| History run detail | one run's route, splits and records: a reference | 840 / 667 (+173) | 821 / 659 (+162) | 858 / 763 (+95) | (may scroll) |
| Run records | every run record and the heatmap: a reference | 781 / 667 (+114) | 796 / 659 (+137) | 833 / 763 (+70) | (may scroll) |
| Equipment check | the whole equipment checklist (30+ items) and the dumbbell rack | 2590 / 667 (+1923) | 2542 / 659 (+1883) | 2541 / 763 (+1778) | (may scroll) |
| Equipment weights | every bar and machine weight of the gym: a list or reference page: it grows with what is saved | 400 / 667 | 401 / 659 | 404 / 763 | (may scroll) |
| Import review | every imported exercise and set to check: a list or reference page: it grows with what is saved | 2067 / 667 (+1400) | 2049 / 659 (+1390) | 2032 / 763 (+1269) | (may scroll) |
| "What does it have?" sheet | the gym's whole equipment list to check (30+ items); Looks right stays pinned | 2376 / 433 (+1943) | 2363 / 423 (+1940) | 2365 / 523 (+1842) | (may scroll) |

Flags:

- before, iPhone SE, Weight picker sheet: L, at the largest text under a bar: span "Each side" cut off at 494 (ends 497); span "45" cut off at 494 (ends 497); span "25" cut off at 494 (ends 497)
- before, iPhone SE, Edit set sheet: L, at the largest text under a bar: span "Each side" cut off at 341 (ends 344); span "45" cut off at 341 (ends 344); span "25" cut off at 341 (ends 344)
- before, iPhone SE, Before your first run sheet: L, at the largest text under a bar: button[pocket-go] "Got it" ends 718 > 667; span "Got it" ends 702 > 667
- before, iPhone 15, Weight picker sheet: L, at the largest text under a bar: span "Each side" cut off at 486 (ends 489); span "45" cut off at 486 (ends 489); span "25" cut off at 486 (ends 489)
- before, iPhone 15, Edit set sheet: L, at the largest text under a bar: span "Each side" cut off at 333 (ends 336); span "45" cut off at 333 (ends 336); span "25" cut off at 333 (ends 336)
- before, iPhone 15, Run start: L, at the largest text under a bar: button[run-start] "Start" ends 654 > 568; span "Start" ends 638 > 568
- before, iPhone 15, Run settings sheet: P, the primary button[run-settings-done] "Done" ends 613 below 609
- before, iPhone 15, Before your first run sheet: L, at the largest text under a bar: button[pocket-go] "Got it" ends 703 > 659; span "Got it" ends 687 > 659
- before, iPhone 17 Pro Max, Weight picker sheet: L, at the largest text under a bar: span "Each side" cut off at 590 (ends 593); span "45" cut off at 590 (ends 593); span "25" cut off at 590 (ends 593)
- before, iPhone 17 Pro Max, Edit set sheet: L, at the largest text under a bar: span "Each side" cut off at 437 (ends 440); span "45" cut off at 437 (ends 440); span "25" cut off at 437 (ends 440)
- before, iPhone 17 Pro Max, Live run: L, at the largest text under a bar: span "/mi" ends 571 > 552
- before, iPhone 17 Pro Max, Run paused: L, at the largest text under a bar: span "/mi" ends 572 > 552
- before, iPhone 17 Pro Max, End run confirm: L, at the largest text under a bar: span "/mi" ends 572 > 552

