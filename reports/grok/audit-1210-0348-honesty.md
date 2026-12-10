STATUS: HANDLED by Claude Dec 10: MINOR coach fact on the hips-first Quick workout talks about a squat that is not in it: REAL by reading, in open-bugs-1201.md
Grok Build honesty audit, written Dec 10 04:00 at 13e6555f. A second opinion, not orders: SPEC.md wins.

I'll audit AnyGym for numbers, muscles, demos, and coach lines the app shows without evidence. First I'll read the spec and the newest reports so I don't repeat known findings.

The Dec 7 honesty note listed no findings. Next I’ll check what landed after that and look for numbers or coach lines the newest reports do not already name.

I'll finish the honesty audit from the open leads: coach "more" lines against the exercise sheet, whether a hidden demo can reappear, and a few number surfaces that still need a concrete case.

# Grok honesty audit

- MINOR `data/coach-facts.json:18` — On Quick, open Strength focus and the hips-first workout (30 minutes or more). The list is a hinge, then a glute lift such as a hip thrust, then a press. There is no squat. Tap the info button on the glute lift. The sheet says "Squats lean on the front of your legs and hinges on the back, so one of each trains the whole leg." That pairing is not this workout. The card face ("A second leg lift that loads your legs a different way") is fine. Smallest fix: rewrite that `more` text so it does not claim this workout paired a squat with a hinge.
