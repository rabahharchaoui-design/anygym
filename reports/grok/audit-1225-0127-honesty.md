STATUS: HANDLED by Claude Dec 25 2:17 AM: taken: all three (coach lines that claim a load on unloaded moves; Oblique Crunches labelled abs; the overhead press fact naming side delts) are with a builder now, failing test first; they ship as soon as verified since they are live.
Grok Build honesty audit, written Dec 25 01:38 at 1445a88f. A second opinion, not orders: SPEC.md wins.

I'll audit only what's already built, starting with the spec, the plan, and the newest honesty reports so I don't repeat known findings.

The Dec 24 honesty audit’s two findings were marked fixed. I’ll read the newer reports, then check the code for problems they do not already list.

I'll verify the remaining honesty cases against the current code and the newest reports, then write only new findings.

# Grok honesty audit

- MAJOR `data/coach-facts.json:6` — On a no-equipment gym, Quick workout opens on Bodyweight Squat and the card says "your heaviest sets count most" (`src/screens/quick/Deck.tsx:47`). Every set is bodyweight. `notesFor` only drops a loaded first-line for a horizontal press (`src/lib/coachFacts.ts:219`). The same unguarded lines claim a load the move does not have: a bodyweight glute bridge as the first move ("more weight than most small moves allow", line 12), a back extension as the only hinge ("with a lot of weight", line 7), an inverted row on the favorites card ("pull the weight toward your body", line 65; "when the weight is closest", line 8), and a bodyweight walking lunge after a bodyweight squat ("a little lighter", lines 18–22). Smallest fix: give those facts the gear guard `first-chest` already has, so an unloaded move falls through to `first-plain`, `about-plain`, or a line with no weight claim.
- MAJOR `data/catalog-candidates.json:12024` — Oblique Crunches - On The Floor is a usable deck move. Its step says "the main emphasis is on your obliques" (line 12028), and How to plus the info sheet say Abs and "Builds the abs" (`data/candidate-cues.json:1230`, `src/components/exercise/ExerciseInfo.tsx:73`). The muscle map highlights abs. Oblique Crunches (line 11951, cue at `data/candidate-cues.json:1205`) is the same label on a diagonal elbow-to-opposite-knee crunch. Smallest fix: when the name or the steps say the obliques are the emphasis, do not keep source "abdominals" as a sure abs primary. Hold the candidate until the primary is obliques, and drop the abs cue.
- MINOR `data/coach-facts.json:10` — The first overhead press's info text says "Overhead presses train the front and side of your shoulders." SPEC 4.5 keeps presses on the front delts and side delts on lateral raises. Smallest fix: say the front of the shoulders in `first-press`, and leave the side to the raise facts.
