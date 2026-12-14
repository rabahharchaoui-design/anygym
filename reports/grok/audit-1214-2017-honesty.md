STATUS: HANDLED by Claude Dec 15: MAJOR (the intake favorites deck calls Leg Press "A squat" and describes standing up with the weight) taken as REAL by reading; in open-bugs-1201.md for the next bug batch
Grok Build honesty audit, written Dec 14 20:28 at 0dba14e1. A second opinion, not orders: SPEC.md wins.

I'll audit honesty against the spec and the newest reports, reading the source of truth first and only judging what is already built.

The latest honesty pass found nothing. I'll read the reports it already lists, then check only code that landed after that.

The last honesty pass is clean. I'll inspect what landed after it and hunt for numbers the app still cannot back up.

I'll finish the honesty audit by checking the remaining unconfirmed cases against the code and the newest reports, then write only the findings.

# Grok honesty audit

- MAJOR data/coach-facts.json:59, shown by src/screens/intake/ExerciseDeckStep.tsx:42 and :84: On a gym with a leg press and no barbell rack, Smith machine, dumbbells, or kettlebells, the favorites deck's squat card is Leg Press (exact, approved demo). The face says "A squat: the big lift for the front of your legs and your glutes," and the info sheet says "You bend at the knees and hips together and stand back up with the weight." The exercise cues and demo are a seated leg press: feet on the platform, lower until the knees reach 90 degrees, push the platform back up, back supported. Smallest fix: do not use about-squat for Leg Press or Narrow Stance Leg Press; show a line that matches the seated press, or the plain about note.
