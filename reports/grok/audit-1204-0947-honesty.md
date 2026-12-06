STATUS: HANDLED Dec 6: verified against the code (reports/codex/review-batch-1206.md); real points are PLAN item R10; "Continue hidden under the rest bar" was not real (measured on iPhone 15).
Grok Build honesty audit, written Dec 04 10:07 at 47294a33. A second opinion, not orders: SPEC.md wins.

I'll audit honesty against the spec: read the project rules, the newest reports, and only the code that is already built.

The latest honesty reports come first so I don't repeat findings already on the record.

The Dec 3 audits already cover pattern targets and the import hash. I'll look through the built paths for numbers and muscles those reports did not list.

I'll finish the honesty audit from the open leads and only report a problem the newest reports do not already list.

# Grok honesty audit

- MINOR `data/coach-facts.json:33` — On a 4-day plan, Lower B starts with a hip hinge and later has a leg curl. At a dumbbell gym the hinge is Stiff-Legged Dumbbell Deadlift, whose sheet says Hamstrings. `roleAt` (`src/lib/coachFacts.ts:135`) still treats that as the curl's anchor, so the curl card reads "Works the back of your legs, which the hinge trains less." The same line appears after a left swipe from Deadlift to Romanian Deadlift. Smallest fix: say the curl covers the knee bend the hinge misses, and do not use this fact when the anchor's sure primary is already hamstrings.
- MINOR `data/coach-facts.json:52` — The first left swipe on Deadlift offers Romanian Deadlift (same pattern, so `close` stays false). The info button then says "It trains the same muscles through the same motion as the move you swapped away." Deadlift's sheet leads with Lower back. Romanian Deadlift, sumo, and the stiff-leg deadlifts lead with Hamstrings. Smallest fix: drop the same-muscles sentence and say it is the same kind of movement.
