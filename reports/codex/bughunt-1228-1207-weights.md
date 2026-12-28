STATUS: HANDLED by Claude Dec 28: (1) and (3) are on the open list (v1.1 and Dec 25 line). (2) is new and small (a message names a dumbbell pair's total without saying so); added to the open list, a builder takes it next.

I found three issues in completed features. The first and third were reported earlier and remain open; the second is a weight-display defect in the current source.

1. **MAJOR — STILL OPEN: Machine settings can describe a different station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Machine answers are keyed by exercise rather than by physical station. Two machines used for the same exercise can therefore share a starting resistance or side count even when they differ. A cable exercise can also inherit another cable’s stack setting without confirmation. The app can consequently display and save a load calculated using the wrong equipment.

   **Exact fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Require confirmation before applying a shared cable answer.

2. **MINOR — Last-time copy failure reports a dumbbell pair’s total as the weight.**  
   [exerciseLoad.ts:306](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:306)

   If the user previously lifted **30 lb in each hand** and today’s rack cannot provide that weight, tapping Last time can say “60 lb cannot be made exactly with today’s equipment.” The message uses the combined pair total without saying it is a total, even though dumbbell choices are presented per hand. No wrong load is saved by this refusal, but the message can mislead the user choosing a replacement.

   **Exact fix:** For `dumbbell_each`, format `heldWeightOf(prev)` with the load kind and append “each”; retain total formatting for loads whose input is a total.

3. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)

   Past workouts get their city from the gym’s current record. Changing the gym’s city can therefore make a later Finish screen incorrectly award or suppress a first-visit result.

   **Exact fix:** Snapshot the city on each session at start or finish and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

The previously reported unit-switch rack replacement and saved dumbbell rounding issues have fixes in this checkout, so I did not repeat them. The load constructors I traced store the unit and relevant bar or machine base, plates, collars, side count, and stack add-on with the load. Plate inventory tracks enabled sizes rather than quantities; the specification describes size toggles, so I have not counted that limitation as a defect.

This was a read-only source review, not an exhaustive proof or an iPhone reproduction. I did not run the app or tests. The required status command could not write its log in the read-only environment. No files were edited.