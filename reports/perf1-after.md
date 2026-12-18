# PERF1 after: screen switching, before and after

Branch build-perf1 (on s4-run aa0df1ed with build-mp1 merged). Same walk, same seeded phone and same probe as
reports/perf1-before.md (tests/helpers/perf1Walk.ts, tests/helpers/switchProbe.ts). To compare under the same
conditions, each before and after pair below ran AT THE SAME TIME on this Mac (the before build kept in a copy of
its dist, the after build fresh), while another builder's full suite was also running (load average about 25): the
absolute numbers are higher than on a quiet machine, the pairs are fair. A quiet machine reference is kept too
(reports/perf1/raw/quiet-*.json: the first before run and a run after B only).

Each cell: tap to real content / skeleton or blank on screen / longest frame gap / view transition, in ms (later
visits: medians). "First" is the first visit after the app settled.

| Step | Visit | before, iPhone 15 WebKit | before, Chromium 4x CPU | after, iPhone 15 WebKit | after, Chromium 4x CPU |
|---|---|---|---|---|---|
| Plan tab | first | 13 / 0 / 58 | 135 / 0 / 135 | 15 / 0 / 36 | 138 / 0 / 134 |
| Plan tab | later | 11 / 0 / 19 | 120 / 0 / 123 | 15 / 0 / 26 | 134 / 0 / 135 |
| Run tab | first | 30 / 0 / 30 | 247 / 0 / 195 | 16 / 0 / 45 | 146 / 0 / 142 |
| Run tab | later | 13 / 0 / 26 | 135 / 0 / 135 | 22 / 0 / 29 | 148 / 0 / 139 |
| History tab | first | 102 / 89 / 42 | 1122 / 1031 / 471 | 32 / 9 / 32 | 908 / 461 / 447 |
| History tab | later | 114 / 94 / 40 | 416 / 294 / 170 | 14 / 0 / 32 | 177 / 0 / 194 |
| You tab | first | 14 / 0 / 35 | 158 / 0 / 183 | 19 / 0 / 34 | 248 / 0 / 153 |
| You tab | later | 151 / 0 / 177 | 415 / 0 / 512 | 12 / 0 / 18 | 141 / 0 / 141 |
| Today tab | first | 78 / 71 / 41 | 262 / 151 / 151 | 11 / 0 / 33 | 143 / 0 / 145 |
| Today tab | later | 80 / 67 / 20 | 682 / 547 / 152 | 26 / 0 / 33 | 198 / 0 / 144 |
| Push a History workout | first | 30 / 0 / 22 / 276 | 399 / 51 / 213 / 602 | 21 / 0 / 27 / 251 | 664 / 31 / 330 / 638 |
| Push a History workout | later | 40 / 0 / 27 / 282 | 254 / 0 / 155 / 505 | 23 / 0 / 36 / 262 | 264 / 0 / 246 / 546 |
| Pop back to History | first | 124 / 90 / 65 / 292 | 342 / 123 / 172 / 442 | 45 / 0 / 35 / 289 | 256 / 0 / 142 / 548 |
| Pop back to History | later | 137 / 100 / 60 / 302 | 487 / 140 / 209 / 689 | 44 / 0 / 49 / 290 | 171 / 0 / 153 / 447 |
| Push History and records (a lift) | first | 499 / 472 / 39 / 286 | 1272 / 1000 / 143 / 548 | 103 / 77 / 43 / 306 | 412 / 154 / 150 / 583 |
| Push History and records (a lift) | later | 59 / 26 / 26 / 291 | 294 / 0 / 162 / 638 | 41 / 0 / 35 / 312 | 201 / 0 / 128 / 544 |
| Pop back to the workout | first | 43 / 0 / 38 / 280 | 198 / 0 / 139 / 466 | 47 / 0 / 43 / 280 | 375 / 0 / 241 / 633 |
| Pop back to the workout | later | 43 / 0 / 31 / 300 | 237 / 0 / 159 / 546 | 48 / 0 / 35 / 289 | 223 / 0 / 118 / 498 |
| Push Badges | first | 45 / 16 / 23 / 268 | 418 / 0 / 367 / 933 | 34 / 0 / 42 / 271 | 232 / 0 / 127 / 555 |
| Push Badges | later | 45 / 0 / 52 / 287 | 160 / 0 / 147 / 471 | 29 / 0 / 69 / 265 | 254 / 0 / 142 / 554 |
| Pop back to You | first | 154 / 0 / 143 / 397 | 569 / 0 / 474 / 898 | 48 / 0 / 33 / 288 | 155 / 0 / 131 / 489 |
| Pop back to You | later | 165 / 0 / 150 / 413 | 474 / 0 / 430 / 760 | 41 / 0 / 34 / 283 | 228 / 0 / 144 / 474 |
| Push Gyms | first | 26 / 0 / 33 / 264 | 247 / 0 / 153 / 713 | 28 / 0 / 30 / 266 | 180 / 0 / 142 / 520 |
| Push Gyms | later | 37 / 0 / 48 / 270 | 264 / 0 / 139 / 491 | 18 / 0 / 22 / 257 | 242 / 0 / 137 / 536 |
| Push a gym | first | 28 / 0 / 27 / 269 | 318 / 0 / 180 / 574 | 33 / 0 / 25 / 273 | 324 / 0 / 181 / 601 |
| Push a gym | later | 28 / 0 / 22 / 253 | 223 / 0 / 141 / 552 | 27 / 0 / 25 / 274 | 232 / 0 / 119 / 546 |
| Pop back to Gyms | first | 53 / 0 / 39 / 284 | 162 / 0 / 150 / 416 | 33 / 0 / 32 / 272 | 252 / 0 / 129 / 575 |
| Pop back to Gyms | later | 44 / 0 / 33 / 284 | 285 / 0 / 150 / 555 | 32 / 0 / 21 / 268 | 274 / 0 / 151 / 558 |
| Push Quick | first | 115 / 87 / 28 / 280 | 281 / 0 / 149 / 594 | 123 / 95 / 31 / 268 | 293 / 0 / 146 / 641 |
| Push Quick | later | 107 / 83 / 40 / 267 | 289 / 0 / 145 / 587 | 137 / 99 / 45 / 271 | 233 / 0 / 144 / 559 |
| Pop back to Today | first | 92 / 48 / 35 / 290 | 167 / 76 / 146 / 318 | 31 / 0 / 31 / 281 | 279 / 0 / 143 / 621 |
| Pop back to Today | later | 105 / 31 / 70 / 317 | 349 / 132 / 156 / 458 | 35 / 0 / 39 / 282 | 145 / 0 / 144 / 479 |
| Start workout | first | 68 / 28 / 47 / 271 | 282 / 0 / 142 / 470 | 55 / 0 / 40 / 292 | 346 / 0 / 204 / 626 |
| Finish | first | 511 / 0 / 497 / 732 | 1265 / 567 / 551 / 998 | 390 / 0 / 361 / 609 | 612 / 0 / 511 / 872 |

before webkit: 49 screen mounts in 51 changes; before chromium-4x: 49 screen mounts in 51 changes; after webkit: 49 screen mounts in 51 changes; after chromium-4x: 49 screen mounts in 51 changes.

## The five worst switches (iPhone 15 WebKit, paired)

| Switch | Before | After |
|---|---|---|
| One lift's History and records, first open | content 499 ms, 472 ms of skeleton | 103 ms, 77 ms of skeleton |
| Finish (tap to the finish screen) | 511 ms, one 497 ms frame gap | 390 ms, 361 ms gap (the rest is the finish screen's own reads, see below) |
| Back to You (pop) | 165 ms, 150 ms frame gap | 41 ms, 34 ms gap |
| You tab, later visits | 151 ms, 177 ms frame gap | 12 ms, 18 ms gap |
| Back to History (pop) | 137 ms, 100 ms of skeleton | 44 ms, no skeleton |

Also: Today tab on return 80 ms with 67 ms of skeleton, now 26 ms with none (first frame); History tab on return
114 ms with 94 ms of skeleton, now 14 ms with none; Back to Today 105 ms with skeleton, now 35 ms with none;
Badges first open 45 ms with skeleton, now 34 ms with none. At 4x CPU (Chromium): Today on return 682 ms with
547 ms of skeleton, now 198 ms with none; History on return 416 ms with 294 ms of skeleton, now 177 ms with none.

Unchanged on purpose: Quick (about 110 to 137 ms of skeleton on every open) is DECK1's lane (another builder);
Plan and Run were already drawn at once. Screens still mount on every change (49 mounts in 51 changes): the
approach keeps the data, not the screens (see the PR).

## What is still slow, said plainly

- Finish: about 390 ms from the tap to the finish screen on the iPhone 15 profile, one long main thread block.
  Measured on 200 seeded workouts (unit timing with fake IndexedDB): the finish screen's own reads are cheap
  (this workout's records about 10 reads, what it earned and its badges about 17 reads, 15 to 25 ms). The time
  is the XP line: db/xp.ts keeps every workout's PR count only while the saved history is exactly the same, so
  the workout just finished changes it and the PR rows of EVERY counted workout are worked out again: about 860
  reads and 200 to 650 ms of record rule work (PERF1's shared history read already removed the per workout
  re-reads of each lift). A kept or shared read cannot remove the rest safely: an earlier workout's PR rows
  depend on every set before it, so knowing which counts a change leaves valid is the record scaling rework
  (the shape Codex's unmerged readscale branch starts on). Left as it is.
- One lift's History, first open: 77 ms of skeleton remain (the read itself); later opens are at once.
- The first History visit after the app opens still reads (about 9 to 70 ms of skeleton): nothing is kept yet.

## History's list read itself (item C)

listFinished changed: each workout's row facts are kept until one of its sets changes (db/historySummary.ts),
and the first full read is one request. Measured with tests/perf1-history-read.spec.ts, before and after runs at
the same time, iPhone 15 WebKit (tap to content / skeleton):

| Workouts | First History open | Open right after a write (kept read dropped) |
|---|---|---|
| 127 | 79 / 66 → 32 / 13 ms | 69 / 52 → 13 / 0 ms |
| 526 | 253 / 235 → 119 / 101 ms | 235 / 219 → 14 / 0 ms |

The first open with 500+ workouts still reads every set once (about 120 ms); every later open only reads the
workouts that changed. With 526 workouts the first frame after a write takes about 70 ms to draw (14 rows, the
calendar and the feed over every workout), with the content in it.

## After merging the fixed build-mp1 again (Dec 18)

The merge (mp1's entrance now waits for a lazy page to draw) changed no number noticeably: a post-merge walk on
iPhone 15 WebKit (reports/perf1/raw/merged-webkit.json, on a quieter machine) gives Today on return 15 ms, History
on return 15 ms, Back to History 48 ms, all with no skeleton; Finish 375 ms. A kept screen has its blocks in its first
commit, so the entrance plays at once on it (it waits only when a page is still loading).
