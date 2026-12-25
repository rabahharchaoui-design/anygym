STATUS: HANDLED by Claude Dec 26 6:12 AM: taken: a builder is verifying and fixing the three kettlebell labels at the rule (branch fix-honesty-1226). It is live wording, but nothing deploys until G answers inbox 1226-0131-0bcf (his directive: no merge or push without his yes).
Grok Build honesty audit, written Dec 26 01:27 at 96a09339. A second opinion, not orders: SPEC.md wins.

I'll audit AnyGym for numbers, muscles, demos, and coach lines the app cannot back up. First I'll read the spec, the plan, and the newest reports so I don't repeat known findings.

The Dec 25 honesty findings were marked fixed. I’ll check that those paths stay honest, then look for new numbers, muscles, and coach lines the app still cannot back up.

The last pass covered coach-fact weight claims and a few muscle labels. I’ll check the exercises the decks actually show for names and steps that contradict the muscle the app states.

The prior pass left one unreported honesty bug. I am checking that the line numbers and the newest reports still match before I write the audit.

# Grok honesty audit

- MAJOR `data/catalog-candidates.json:10321` (muscle line `data/catalog-candidates.json:10344`, Good for `data/candidate-cues.json:1080`; the same Abs claim at `data/catalog-candidates.json:9652` / `data/candidate-cues.json:988` and `data/catalog-candidates.json:9902` / `data/candidate-cues.json:1034`): On a swap or curate card, Kettlebell Windmill, Kettlebell Figure 8, and Kettlebell Pass Between The Legs are usable deck moves, so How to (`src/screens/workout/HowTo.tsx:62`) and the info sheet (`src/components/exercise/ExerciseInfo.tsx:73` and `:108`) say Abs and "Good for: Builds the abs," and the map lights the abs. A windmill is a locked-out overhead arm and a bend to one side until the free hand reaches the floor (`public/exc/Kettlebell_Windmill/1.webp`; the steps at `data/catalog-candidates.json:10345` never name the abs). The figure 8 and the pass are a hip hinge handing a kettlebell between the legs (`public/exc/Kettlebell_Figure_8/0.webp`, `public/exc/Kettlebell_Pass_Between_The_Legs/1.webp`; steps at `:9672` and `:9924` never name the abs). SPEC 4.5 keeps the abs and the obliques apart, and a bent-over pass is a hinge. The Dec 25 hold only catches the word "oblique," so these three still show. Smallest fix: in `src/lib/candidates/usable.ts` `muscleReasons`, hold a core candidate whose steps never name the abs and instead bend to one side or pass a weight between the legs, so the deck does not show Abs or "Builds the abs."
