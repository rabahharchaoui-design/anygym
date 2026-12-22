# PERF1 before: screen switching on today's s4-run (with PR 31 motion merged)

Measured Dec 18 on branch build-perf1 at a1084d6c (s4-run aa0df1ed plus build-mp1 merged, no PERF1 change yet),
VITE_DEV_PREVIEW build, Playwright iPhone 15 profile. Walk: tests/helpers/perf1Walk.ts (run with
`PERF1_WALK=1 PERF1_LABEL=before npx playwright test tests/perf1-walk.spec.ts tests/perf1-walk-chromium.spec.ts --project="iPhone 15"`),
table: `node scripts/perf1-table.mjs before`. Seeded phone: past the intake, 150+ finished workouts over a
year in two gyms (tests/helpers/history-fixture.ts, 52 weeks), a third gym, 30 runs. Every number is taken
inside the page from the tap's pointerdown, frame by frame (tests/helpers/switchProbe.ts). "First" is the
first visit after the app settled (the idle preloads of 7.3 had run); "later" is the median of the later visits.
WebKit runs at full speed (no CPU throttle exists for it); the second column is Chromium at the same size
with the CPU slowed 4x through CDP, whose idle frame gap is already about 130 ms, so read its gaps relative to that.

Each cell: tap to real content / skeleton or blank on screen / longest frame gap / view transition (ms; medians of the later visits).

| Step | Visit | before, iPhone 15 WebKit | before, Chromium 4x CPU |
|---|---|---|---|
| Plan tab | first | 24 / 0 / 17 | 134 / 0 / 138 |
| Plan tab | later | 13 / 0 / 18 | 163 / 0 / 135 |
| Run tab | first | 27 / 0 / 27 | 128 / 0 / 130 |
| Run tab | later | 15 / 0 / 17 | 86 / 0 / 131 |
| History tab | first | 85 / 72 / 39 | 252 / 101 / 151 |
| History tab | later | 79 / 65 / 31 | 270 / 106 / 151 |
| You tab | first | 15 / 0 / 20 | 118 / 0 / 118 |
| You tab | later | 86 / 0 / 86 | 250 / 0 / 281 |
| Today tab | first | 49 / 34 / 18 | 164 / 0 / 143 |
| Today tab | later | 63 / 50 / 18 | 222 / 92 / 138 |
| Push a History workout | first | 30 / 0 / 26 / 268 | 231 / 0 / 138 / 465 |
| Push a History workout | later | 30 / 0 / 18 / 269 | 233 / 0 / 147 / 497 |
| Pop back to History | first | 101 / 53 / 37 / 300 | 183 / 131 / 137 / 331 |
| Pop back to History | later | 104 / 57 / 33 / 304 | 170 / 0 / 135 / 446 |
| Push History and records (a lift) | first | 281 / 251 / 33 / 295 | 388 / 273 / 132 / 402 |
| Push History and records (a lift) | later | 49 / 19 / 24 / 279 | 120 / 0 / 141 / 429 |
| Pop back to the workout | first | 44 / 0 / 32 / 285 | 197 / 0 / 140 / 519 |
| Pop back to the workout | later | 48 / 0 / 34 / 288 | 216 / 0 / 141 / 474 |
| Push Badges | first | 33 / 0 / 19 / 270 | 288 / 0 / 169 / 571 |
| Push Badges | later | 46 / 17 / 25 / 273 | 186 / 0 / 153 / 528 |
| Pop back to You | first | 99 / 0 / 86 / 336 | 233 / 0 / 195 / 529 |
| Pop back to You | later | 103 / 0 / 90 / 343 | 286 / 0 / 252 / 570 |
| Push Gyms | first | 29 / 0 / 20 / 267 | 293 / 0 / 152 / 632 |
| Push Gyms | later | 31 / 0 / 22 / 268 | 169 / 0 / 125 / 429 |
| Push a gym | first | 30 / 0 / 18 / 268 | 150 / 0 / 147 / 417 |
| Push a gym | later | 29 / 0 / 25 / 268 | 188 / 0 / 141 / 451 |
| Pop back to Gyms | first | 50 / 0 / 34 / 287 | 185 / 0 / 152 / 486 |
| Pop back to Gyms | later | 47 / 0 / 32 / 285 | 178 / 0 / 151 / 422 |
| Push Quick | first | 99 / 67 / 19 / 269 | 476 / 147 / 187 / 592 |
| Push Quick | later | 82 / 51 / 20 / 272 | 415 / 261 / 135 / 413 |
| Pop back to Today | first | 65 / 33 / 19 / 293 | 507 / 246 / 133 / 519 |
| Pop back to Today | later | 81 / 50 / 20 / 273 | 659 / 391 / 154 / 504 |
| Start workout | first | never / 1173 / 26 / 263 | 285 / 0 / 146 / 540 |
| Finish | first | never / 1200 / 21 | never / 0 / 145 |

before webkit: 49 screen mounts in 51 changes; before chromium-4x: 49 screen mounts in 51 changes.

(The Start workout and Finish rows of the WebKit column were taken with a first version of the probe that only looked
inside the tab shell; the workout and Finish are drawn outside it, so they read "never". The after report has
both rows measured again on this same before build.)

## Grok's findings (morning build of Dec 18) against today's s4-run

- Today shows a skeleton on every return: STILL HOLDS. 34 to 51 ms of skeleton, content 49 to 63 ms after the tap (WebKit); 83 to 92 ms of skeleton at 4x.
- History shows a skeleton on every return, and on Back from a workout: STILL HOLDS. About 65 ms of skeleton, content about 80 ms (tab) and 100 ms (Back).
- Plan, You and Run draw in about 15 to 45 ms: HOLDS (13 to 27 ms).
- The first push into a History workout is blank for about 630 ms with a 368 ms frame gap: NOT REPRODUCED on this build. Content 30 ms after the tap, the push 268 ms like later pushes, no blank frame, longest gap 26 ms. The detail file is not preloaded yet, so on a phone that reads it from the offline cache for the first time the hold (up to 350 ms) can still happen; D preloads it anyway.
- One lift's History and records shows a long skeleton: HOLDS on the first open (251 ms of skeleton, content 281 ms); later opens 19 ms.
- First visits to You and Run drop frames (67 to 76 ms gaps): NOT REPRODUCED on the first visit (20 and 27 ms), but NEW: every LATER visit to You, and every Back to You, has one 77 to 92 ms frame gap (627 ms worst at 4x). Cause: the XP line's read (db/xp.ts totalXp: every workout's records worked out again) runs on each mount.
- Every screen change remounts the screen: HOLDS (49 screen mounts in 51 changes; the other two are the workout and Finish, drawn outside the shell).
- Quick (not in Grok's list): 51 to 67 ms of skeleton on every open. Quick is the other builder's lane (DECK1), left alone here.
