# Codex audit audit-theme-intake-and-onboarding-20261201 (Dec 01 04:00, read only, from s4-run)

1. **MAJOR — STILL OPEN — [planPick.ts:121](/Users/rabah/projects/anygym-codex-build2/src/lib/intake/planPick.ts:121)**  
   A curated plan can be treated as a complete match even when it ignores the person’s cardio answer. To reproduce, choose **Build muscle**, **3+ years**, **5 days**, **75+ minutes**, a **Full gym**, no focus or restrictions, and **None** for cardio. The reveal selects the Classic 5 Day Split as “Your plan,” but that plan includes stair climbing, jump rope, and cycling finishers. The match check does not consider cardio, so [Reveal.tsx:49](/Users/rabah/projects/anygym-codex-build2/src/screens/intake/Reveal.tsx:49) never asks the generator for a plan that respects the answer.

   **Fix:** Check whether the curated plan respects the cardio answer before calling it a match; otherwise generate a suitable plan or clearly disclose the mismatch. Add an intake-to-plan test for the choices above and assert that the accepted plan has no cardio finishers. **Existing coverage:** [yourPlan-3.5.test.ts:95](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/yourPlan-3.5.test.ts:95) checks a curated match without a cardio answer; it does not cover this case.

This was a read-only source review. I did not run the tests.