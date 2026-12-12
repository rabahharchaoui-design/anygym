# Codex audit audit-theme-reduce-motion-20261212 (Dec 12 18:13, read only, from s4-run)

1. **MINOR — STILL OPEN — [Exercises.module.css:40](/Users/rabah/projects/anygym-codex-build2/src/screens/workout/finish/Exercises.module.css:40).** With Reduce Motion on, finish a workout with a logged set and tap **Exercises** on the finish screen. The chevron rotates over time as the list closes or opens. Add a `prefers-reduced-motion: reduce` rule that disables the chevron’s transform transition. Add a test that toggles the list with Reduce Motion on and checks that the rotation is immediate.

   **Existing coverage:** [finish-m18b.spec.ts:276](/Users/rabah/projects/anygym-codex-build2/tests/finish-m18b.spec.ts:276) checks that the list closes and reopens; [finish-m18b.spec.ts:313](/Users/rabah/projects/anygym-codex-build2/tests/finish-m18b.spec.ts:313) checks the reduced-motion celebration. Neither checks the chevron.

This finding is from source and test inspection. I did not run the app or tests, and I changed no files.