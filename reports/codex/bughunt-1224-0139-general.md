STATUS: HANDLED by Claude Dec 24 2:55 AM: three known items, none new: 1 and 2 are product calls FOR G (per-machine settings; all demos offline); 3 is in Codex's carryover2 build, which waits for Grok's review.
I found three issues in completed features that were reported earlier and remain visible in the current source. This was a read-only source review; I did not run the app or tests or verify behavior on an iPhone.

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong equipment.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Settings are keyed by exercise rather than physical machine. Two stations used for the same exercise can therefore share a starting weight, side count, or stack increment even when they differ. An unanswered cable exercise can also inherit a shared cable setting without confirmation. The displayed and saved load can consequently be wrong.

   **Fix:** Give each physical machine a stable, gym-specific ID and let the user select it. Associate its settings and saved loads with that ID; require confirmation before applying an inherited setting. The earlier report notes that this product change is awaiting G’s decision.

2. **MAJOR — STILL OPEN: An unseen exercise demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)

   Exercise photos are excluded from the precache, while background downloading covers the current plan and its substitutions. After losing signal, someone opening an unseen Quick exercise outside that plan may have no form demo. This conflicts with SPEC §0’s requirement that the app work offline after first load.

   **Fix:** Download eligible demo frames for offline use and show when they are ready. Restore them after cache eviction, and test an unseen Quick exercise outside the current plan after disconnecting. The scope of that download is awaiting G’s decision.

3. **MINOR — STILL OPEN: Reducing a Quick builder duration can leave an over-budget workout.**  
   [BuilderScreen.tsx:33](/Users/rabah/projects/anygym/src/screens/quick/builder/BuilderScreen.tsx:33), [quickBuilder.ts:132](/Users/rabah/projects/anygym/src/lib/quickBuilder.ts:132)

   Add exercises, go Back, and choose a shorter duration: the existing picks stay, and Start remains available even when their estimated time exceeds the new budget. The user can start a longer workout than the duration they just chose.

   **Fix:** When a reduced budget is below the kept workout’s estimate, show the overage and require the user to remove exercises or choose a longer duration before Start.

Several older reports describe issues that the current source addresses, including the run restore guard, intake “Skip the rest,” and the Quick builder’s accessible coverage label; I have omitted those. No files were edited.