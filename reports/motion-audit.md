# Motion audit (PLAN MP1, the owner's request of Dec 15, inbox 1215-2136-c185)

What every screen change and tap in the main funnel animates, before MP1 (s4-run 2f9aba89) and after
(branch build-mp1). Numbers come from the code and from a recorded walk of the funnel in WebKit
(iPhone 15 profile): `tests/motion-mp1-walk.spec.ts` with the recorder `tests/helpers/motionProbe.ts`,
raw data in `reports/monolith/mp1/walk-before.json`, `walk-before-reduced.json` (and the `after` files).

The request's numbers, now named once in `src/ui/motion.ts` (`MOTION`, `ENTRANCE`): taps about 120 ms
(`DUR.quick`), screen changes 220 to 320 ms (`DUR.nav` 220), a whole screen change done inside 350 ms,
content staggering in 40 ms apart (`DUR.stagger`) and done under 400 ms, a 0.97 press
(`--press-scale`), transform and opacity only, Reduce Motion: crossfades or instant.

Reduce Motion column: what the same moment does with Reduce Motion on (read live).
"VT" is the View Transitions API (iOS Safari 18+); "fallback" is the CSS or Motion path used without it.

## Screen changes

| # | From → to | What moves | Duration (token) | Reduce Motion | Before → after |
|---|---|---|---|---|---|
| 1 | App open → Today | the screen fades in | 160 ms (`TAB`, `DUR.fast`) | fade only | unchanged |
| 2 | Intake question → next question | question slides; top row, progress and the bottom button stay put; progress grows | 220 ms push (`DUR.nav`, `EASE.push`), progress 240 ms (`DUR.base`) | 80 ms out, 120 ms in crossfade | unchanged |
| 3 | Intake reveal → Today | crossfade (VT `fade`) | 160 ms (`DUR.fast`) | crossfade | after: Today's blocks also stagger in (#S) |
| 4 | Tab → tab (5 tabs, 20 pairs) | arriving screen fades in rising 12 px; the bar stays; the pill slides | 160 ms (`TAB`), pill 160 ms | fade only, pill jumps | before: each tab label's colour also animated 160 ms (not compositor), settled 207 to 411 ms; after: colour changes at once, settled under 250 ms |
| 5 | Today → Build a workout (Quick) | VT push: new screen in from the right, old one 30% left, 0.96, dimmed; target rows cascade | 220 ms push; rows 25 ms apart (`DUR.staggerTight`) | crossfade 80 + 120 ms | before: the top bar's hairline colour animated 160 ms; after: transform and opacity only |
| 6 | Quick target → its deck | idea card grows into the deck card, title type grows onto the deck title, muscle map fills | card 240 ms (`DUR.base`, drawer), grow 280 ms (`DUR.settle`, Quick spring), fill 240 ms | one 150 ms fade (`DUR.reduced`) | before: the card animated the separate `translate` and `scale` properties and the reduced fade was 160 ms; after: one `transform`, 150 ms, the lit muscles fade in with the map |
| 7 | Quick deck → Back to the targets | the deck card folds into its row | 240 ms | 150 ms fade | as #6 |
| 8 | Quick → Back to Today | VT pop (the exact reverse of #5) | 220 ms | crossfade | before: hairline colour 160 ms; after: none |
| 9 | Today Start → the workout | VT expand: Start grows into the workout header, the day card into the list | 160 ms page fade, 280 ms morph (`DUR.settle`) | crossfade, no morph names | unchanged |
| 10 | Today Quick workout → the workout | VT push | 220 ms | crossfade | before: the app behind the sheet animated its corner radius (300 ms); after: radius at once |
| 11 | Workout → Add exercise sheet | sheet springs up, scrim fades, app behind steps back to 0.94 | sheet spring about 240 ms (`SHEET_SPRING`), scrim 160 ms, app 300 ms drawer | sheet fades 160 ms, nothing moves | before: app corners animated (radius, 300 ms); after: transform and opacity only |
| 12 | Sheet → closed (Add 1, scrim, grabber, pull) | sheet slides down, app comes forward | close spring, app 200 ms (`DUR.sheetBack`) | fade | before: corners animated 200 ms and the picker tick's colours 160 ms; with Reduce Motion a pull on the grabber did nothing (bug); after: compositor only, the pull closes with the fade |
| 13 | Day list → exercise | VT push; the row's name grows into the exercise's name (`ex-hero`) | 220 ms page, 280 ms name morph | crossfade, no morph | unchanged (the morph's box is the browser's own size animation on the snapshot: written exception) |
| 14 | Exercise → Back to the list | VT pop, the name morph in reverse | 220 ms, 280 ms | crossfade | unchanged |
| 15 | Day list → Finish | VT push, then the celebration (M18b) | 220 ms push; celebration 2.5 s (`FINISH`), a tap jumps to the end | one fade, numbers at once | unchanged: over 350 ms by design (a celebration, never blocking: Done takes a tap at once) |
| 16 | Finish Done → Today | VT fade | 160 ms | crossfade | after: Today's blocks stagger in |
| 17 | Workout → Minimize | VT down: the workout slides off over Today | 240 ms (`DUR.base`, drawer) | crossfade | unchanged |
| 18 | History → a workout or run | VT push | 220 ms | crossfade | after: the blocks stagger in (#S) |
| 19 | History detail → Back | VT pop | 220 ms | crossfade | unchanged (no entrance on Back) |
| 20 | You → Gyms, Badges, Import, a gym, its equipment | VT push | 220 ms | crossfade | before: the top bar's hairline colour 160 ms and the You tab colour; settled 487 to 570 ms (lazy screens hold the slide until drawn, up to 350 ms, `holdTransition`); after: compositor only, blocks stagger in |
| 21 | Any pushed screen → Back (button or edge swipe) | VT pop; an edge swipe follows the finger, then settles | 220 ms; swipe settle on `PAGE_SPRING` | crossfade; the swipe still works | unchanged |
| 22 | Plan tab → a plan | VT push | 220 ms | crossfade | after: blocks stagger in |
| 23 | Run tab → start → live → summary | countdown beats (1 s each, a written exception), live pages swipe; page dots | dots 160 ms | dots at once | before: the lit page dot animated its width (layout) and colour; after: a transform (scaleX), colour at once |
| 24 | Run intervals: phase change | background colour | before 300 ms colour (not compositor) → after at once | at once | changed |
| 25 | Exercise → How to (form) sheet; a demo photo → full screen viewer | sheet as #11; viewer fades, photo springs from 0.94 | 160 ms fade, sheet spring | fade; before: a swipe down did nothing (bug), after: the swipe closes with the fade | changed |

## Taps and small moments

| # | Moment | What moves | Duration (token) | Reduce Motion | Before → after |
|---|---|---|---|---|---|
| P | Press on any button, link, row, chip | scale 0.97 and dim on the first frame, ease back on release | in 0 ms; release before 160 ms (`DUR.fast`), after 120 ms (`DUR.quick`, the tap time) | dim only | before: only controls with `.pressable` or their own rule pressed (about 20 module copies); after: one shared rule in `src/styles/base.css` covers every `button`, `[role=button]`, `a[href]`, `summary` (zero specificity, so the tab bar's 0.94 and other own presses keep theirs; `data-no-press` opts out) |
| B | Button line under a pressed button | thickens 4 → 8 px | before: `height` animated 160 ms (layout); after: at once | at once | changed |
| C | Chips, toggles, choice cards, wheels, switches, steppers, set type, effort, import and restore rows, picker ticks | before: border, background and text colours faded 160 to 180 ms; after: colours change at once, any scale or opacity keeps its token | 160 ms → 0 | at once | changed (46 colour, radius, filter and layout transitions removed in 39 CSS files) |
| L | Log a set | row dims, ice check draws, rest dock slides up; last set: underline sweep | 180 ms (`DUR.check`), check stroke 240 ms, underline 240 ms | dim and check at once | unchanged: logging stays one tap, the write never waits on it (SV1) |
| R | Rest timer | countdown line follows the 250 ms clock | 260 ms linear (`DUR.follow`) | unchanged | written exception: an SVG stroke drawing (`stroke-dashoffset`), paint only, no layout |
| N | Numbers (timer, totals, plate total) | odometer digits roll | 220 ms (`DUR.roll`) | jump | unchanged |
| H | Coach hint bubble | pops in on the tap spring | spring, visually settled in about 180 ms; its tail runs to 550 ms | fade | unchanged: the spring's invisible tail is over 350 ms but nothing waits on it |
| W | Today's week dial | arcs fill | 600 ms | at once | unchanged: a data drawing on arrival, over 350 ms, never blocks a tap |
| X | Finish: Exercises chevron | turns over | 160 ms | before: still turned (bug); after: at once | changed |
| S | New screen content (new) | headline, then supporting text, then rows rise 10 px and fade in, 40 ms apart; from the fourth block on together | each 200 ms (`DUR.enter`), last starts at 120 ms: done by 320 ms | none (the screen change is the crossfade) | new: `src/ui/entrance.ts`, played once per push, expand or fade into an app shell screen; never on Back, a tab switch, a re-render, Quick (its own cascade) or the workout screens (logging untouched) |

## After the s4-run merge (Dec 18)

The screens that came in with s4-run (History and records with charts, the calendar, the How to
section, Equipment weights, the 7.3 load error) add no colour, size or filter transitions: nothing to
remove there. They take the shared press and, when pushed, the staggered entrance. 7.3 made History's
pages lazy, so the entrance now waits for a lazy screen's blocks to be drawn (inside the 350 ms
budget; after that the screen simply shows). Chips dropped their own 0.96 press for the shared 0.97.

## Shared element morphs

Kept (already honest, cheap and tested): the exercise row's name → the exercise screen's name
(`ex-hero`); Today's Start → the workout header and the day card → the workout (`workout-head`,
`plan-day`); Quick's idea card → the deck card and the target's type → the deck title (Q6); the
intake progress bar.

Rejected: a History row's title → the workout page title (the page reads its workout from the
database after the slide is captured: the morph would land on "Workout" and then change); a gym row →
the gym page (same, read after capture); a finish badge → the trophy case (Done goes to Today, never to
the trophy case: nothing truly continues between those screens); the workout card into the workout
from the resume bar (the bar is a different element in a different place; a morph there would fake a
continuity). Headers: pushed screens keep the iOS push (the whole page, its bar included, slides);
the bars that truly stay (tab bar, workout header, rest bar, intake top row) already stay put.

## Over 350 ms (left on purpose)

The finish celebration (2.5 s, skippable with one tap), the run countdown (1 s beats), the Today week
dial (600 ms), the hint bubble's spring tail (550 ms), the form demo loops and skeleton shimmer (loops,
not a screen change), and lazy screens that hold the slide until drawn (at most 350 ms, then the slide
runs regardless). None of them blocks a tap.

## Headline numbers

36 moments listed (25 screen changes, 11 taps and small moments); 21 changed by MP1. In the recorded
walk (iPhone 15, same steps both builds): before, 15 of the recorded steps animated something other
than transform or opacity (tab label colours, the top bar hairline, the app's corners behind a sheet,
picker tick colours, the button line's height); after, 2 (the check's stroke drawing and the browser's
own box morph of the exercise name, both written exceptions above). Pushes and pops stay 220 ms, every
screen change's animations end inside 350 ms (the finish celebration excepted), and the History push
now settles in 307 ms with its entrance (345 ms before, without one). Measured settle times include
lazy screens holding their slide (Gyms 529 ms before and after: the hold, not the animation).

One number in the request differs from an existing test: tab switches crossfade in 160 ms (M19e,
`tests/motion-m19e.spec.ts` pins 160) where the request says screen changes take 220 to 320 ms. Left
at 160 ms (a tab switch is a crossfade, not a slide); for G to decide.

## Recording

`reports/monolith/mp1/mp1-before.mp4`, `mp1-after.mp4`, `mp1-before-after.mp4` (side by side, before
on the left) and `mp1-before-after.gif`: the same scripted walk of the funnel on both builds (WebKit,
iPhone 15 profile, headless: not a phone's frame rate).

## Tests

`tests/motion-mp1.spec.ts` (iPhone 15 and SE): the push token and curve, compositor only, under 350
ms, settled inside 400 ms, the stagger (30 to 50 ms apart, done under 400 ms), the reverse on Back
with no entrance replay, the tab crossfade, the 0.97 press, and with Reduce Motion: only opacity,
navigation works, the sheet pull and the demo swipe close.
