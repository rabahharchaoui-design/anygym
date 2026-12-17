STATUS: HANDLED by Claude Dec 17: the MAJOR findings are in open-bugs-1201.md and Codex job 60-TF1-grok1217; the rest wait for the weekly batch.
Grok Build honesty audit, written Dec 17 05:17 at 6b1c6d92. A second opinion, not orders: SPEC.md wins.

I'll audit the built app for numbers, muscles, demos, and coach lines it cannot back up. First I'll read the spec, the plan, and the newest reports so I don't repeat findings already listed.

The last honesty audit is from December 14. I'll read that and the newest Codex reports, then check only the built code for new bad-data cases.

XP and the new badges landed after the last honesty pass. I'll read those rules against the spec and look for numbers the screens still invent.

I'll lock the exact lines for the coach copy and the screens that show it, then write the audit from those.

The display lines match. I'll confirm the Quick chest path still attaches the loaded first-lift line to a bodyweight press.

# Grok honesty audit

- MAJOR `data/coach-facts.json:63` (`about-hpush`), `:60` (`about-squat`), `:64` (`about-vpush`), and `:74` (`about-glutes`), shown by `src/screens/intake/ExerciseDeckStep.tsx:42` and `:84`: On a no-equipment gym the favorites deck's approved cards are Pushups, Bodyweight Squat, Handstand Push-Ups, and Single Leg Glute Bridge, and the info sheet invents an external weight. Pushups says "You push the weight away from your chest and bring it back with control" while the cues lower the chest to the floor and press the body back up. Bodyweight Squat says "stand back up with the weight." Handstand Push-Ups says "You push the weight from your shoulders to straight arms overhead" while the cues say push yourself back up. Single Leg Glute Bridge says "Your hips push the weight while your knees barely move" while the cues pull one knee to the chest and drive the hips up. The next round repeats the same lines on Incline Push-Up and Butt Lift. `about-squat`'s `notGear: leg_press` does not exclude a move whose gear list is empty, and the other three facts have no gear guard. Smallest fix: do not use those loaded about facts for body-only moves (`notFor` those ids, or a bodyweight guard) and fall through to `about-plain`, or to a line that does not invent a weight. For the single-leg bridge, do not say the knees barely move.

- MAJOR `data/coach-facts.json:5` (`first-chest`), filled by `notesFor` in `src/lib/coachFacts.ts:211` (the move is never passed in) and shown on the Quick card by `src/screens/quick/DeckCard.tsx:18` and `src/screens/quick/Deck.tsx:47`: A no-equipment Chest target has only Pushups and Incline Push-Up, so Quick opens a Push day led by Pushups. The card says "Pushups first: you lift the most weight while fresh, the main driver of chest growth." There is no weight. The person is pressing their body. Smallest fix: use `first-chest` only for a loaded press; otherwise `first-plain` ("the biggest lift goes first, while you are fresh").
