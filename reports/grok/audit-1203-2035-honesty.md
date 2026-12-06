STATUS: HANDLED Dec 6: verified against the code (reports/codex/review-batch-1206.md); real points are PLAN item R10; "Continue hidden under the rest bar" was not real (measured on iPhone 15).
Grok Build honesty audit, written Dec 03 20:51 at cfd1a239. A second opinion, not orders: SPEC.md wins.

I'll audit AnyGym for numbers, muscles, demos, and coach lines the app cannot back up. First I'll read the spec, the plan, and the newest reports so I don't repeat findings already listed.

The Dec 2 honesty report never finished its findings. I'll check what shipped since then and look for numbers or coach lines the app still cannot back up.

I'll confirm the pattern-target path against the catalog and the newest reports before writing the audit.

The Dec 2 honesty note stopped before this check. I'll trace whether pattern targets are shown as trained muscles.

# Grok honesty audit

- MAJOR `src/db/training.ts:36` — A proving set is stamped with the movement pattern's target list. `liftOf` already requires the exercise sheet's primary muscles (`focusFacts`) and then discards them. Log 3 working sets of Romanian deadlift (exact match to `Romanian_Deadlift`: primary hamstrings; glutes and lower back are secondary). Each set is stored as hamstrings, glutes, and lower back, so the back group reaches 3 sets. On Quick, Back and Pull say "Trained today" (`src/screens/quick/TargetRows.tsx:58`, from `readRecoveryLog`). A non-plan History row is titled "Quick · Legs + Back" (`src/screens/history/historyWords.ts:31`). Log 3 working sets of barbell deadlift (exact match to `Barbell_Deadlift`: the only primary is lower back) and Quick's Legs row says "Trained today", because the hinge pattern added hamstrings and glutes. The same workout is titled "Quick · Legs + Back". When every remaining plan day is blocked, Today's recovery card can read "Hamstrings, glutes and lower back trained today" (`src/lib/plan/scheduleWords.ts:33`). SPEC 20.3 says secondary muscles never count. Smallest fix: `targetsOf` returns `focusFacts(row.exerciseId, p).muscles` instead of `p.targets`.
- MINOR `data/coach-facts.json:10` — The info button on the first overhead press (`Standing_Military_Press`, shoulders override "front") says "Overhead presses train the front and side of your shoulders, with your triceps helping." SPEC 4.5 assigns presses to the front delts. The lateral-raise fact in the same file (`finish-side`, line 30) says the side gets little work from presses. Smallest fix: rewrite that `more` sentence so the press trains the front of the shoulders.
