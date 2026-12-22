STATUS: HANDLED by Claude Dec 22: the MAJOR family (coach notes that speak of load on gyms with none) is Codex job 67-TF1-coachfacts2 with a sweep test; minors wait for the weekly batch.
Grok Build honesty audit, written Dec 22 11:19 at 1ca62185. A second opinion, not orders: SPEC.md wins.

I'll read the spec, the plan, and the newest audit reports first so this pass only covers honesty bugs that are still open.

The newest honesty report is from Dec 21, and Codex has a Dec 22 bug hunt. I'll read those plus the spec's no-bad-data rules before looking at the code.

The Dec 22 merge landed after the last honesty pass. I'll read that diff and the surfaces that still print a number, muscle, or coach line.

# Grok honesty audit

- MAJOR `data/coach-facts.json:6`, shown on the Quick card by `src/screens/quick/Deck.tsx:47`. On a no-equipment gym, Strength and Leg day open on Bodyweight Squat and the card says "your heaviest sets count most." There is no external load, and every set is bodyweight. Smallest fix: give `first-squat` the same gear guard `first-chest` already has, so an unloaded squat uses `first-plain`.
- MAJOR `data/coach-facts.json:20`, info text from `src/screens/quick/CurateStage.tsx:63`. That same Leg day puts Single Leg Glute Bridge second. The info sheet says "The second lift is a little lighter because the first did the heavy work." Both moves are bodyweight, so neither is lighter. Smallest fix: when neither move has loaded gear, drop the lighter/heavy sentence.
- MAJOR `data/coach-facts.json:12`, card face from `src/lib/quickBuilder.ts:77` and, after Remove, the curate info sheet. Build your own with no equipment shows Single Leg Glute Bridge as "so the heavy sets count." Remove Bodyweight Squat on Leg day and the info sheet adds "with more weight than most small moves allow." The demo is a floor bridge. Smallest fix: require loaded gear on `first-glutes`, the same way `about-glutes` already does, and use `first-plain` otherwise.
- MAJOR `src/lib/upNext.ts:53`, filled into `data/coach-facts.json:30` and shown on the Quick card. On a bands-only gym, Shoulder day is Handstand Push-Ups, then Band Lateral Raise. The raise says "Builds the shoulder width your overhead press does not reach." The only press in the workout is the handstand. The info sheet also calls the band "a light weight." Smallest fix: in `liftWord`, name a handstand push-up the way a push-up is already named, and do not call a band a light weight.
- MAJOR `data/coach-facts.json:71`, info sheet at `src/screens/intake/ExerciseDeckStep.tsx:84`. A gym with only a dip station shows Dips on the favorites deck. A gym with only a bench shows Bench Dips. The info sheet says "You straighten your elbow against the weight." Both demos lower and press the body. Smallest fix: `notFor` those two ids, and use a line that says you press yourself up.
- MAJOR `data/coach-facts.json:65`, same info sheet. A smith-only gym's favorites deck includes Inverted Row (10th of 12). The info sheet says "You pull the weight toward your body." The cues hang you under the bar and pull your chest up to it. Smallest fix: `notFor` `Inverted_Row`, and say you pull your chest to the bar.
