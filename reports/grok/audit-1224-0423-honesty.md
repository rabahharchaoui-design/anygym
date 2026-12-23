STATUS: NEW
Grok Build honesty audit, written Dec 24 04:31 at 019173a0. A second opinion, not orders: SPEC.md wins.

I'll start with the spec, the plan, and the newest honesty reports so the audit only covers built behavior and skips findings already listed.

# Grok honesty audit

- MAJOR `src/lib/candidates/usable.ts:94` Side Jackknife is a usable core-deck move (`reports/deck1-candidates.md:274`). Its source instructions are empty (`data/catalog-candidates.json:17700`) and the only muscle stored is Abs (`:17699`). `candidateMuscles` (`src/lib/candidates/view.ts:10`) turns that into a sure map, so the How to tag (`src/screens/workout/HowTo.tsx:62`) and the info sheet (`src/components/exercise/ExerciseInfo.tsx:72`) say "Abs" and light the front abs. The photos in `public/exc/Side_Jackknife/` are a side-lying jackknife: start on the side, end with the top leg and torso lifted. SPEC 4.5 maps that movement to the obliques, not the abs, and a core swap can offer it as an abs move. Smallest fix: treat an empty instruction list as no sure muscle in `muscleReasons`, so the deck holds it until the part is set to obliques. Do not show Abs.
- MINOR `data/catalog-candidates.json:13786` Pallof Press With Rotation is a usable core move. The same How to tag and info sheet say "Abs · Chest, triceps" and light the chest. The cues are "Press the handle straight out, core tight" and "Twist away a quarter turn, hips still, then return slowly" (`data/candidate-cues.json:1410`). The instructions keep the arms straight and work the core against a cable from the side. They do not train the chest. Shoulders on this same move are already left out (`data/catalog-candidates.json:13773`, "only steady the body"). Smallest fix: leave chest out the same way, so the line does not name the chest.
