1. **MAJOR — STILL OPEN: Machine settings can be applied to a different physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60), [equipment.ts:42](/Users/rabah/projects/anygym/src/db/equipment.ts:42)

   Settings are keyed by exercise, not by physical machine. Two machines used for the same exercise can therefore share a starting resistance, loaded-side count or stack increment even when they differ. An unanswered cable exercise can also inherit a shared cable setting without confirmation. The app can show and save a load calculated for the wrong station.

   **Exact fix:** Give each physical machine a stable, gym-specific ID and let the user select it. Associate its settings and saved loads with that ID, and require confirmation before using an inherited setting. The earlier report notes that this product change is awaiting G’s decision.

2. **MAJOR — STILL OPEN: An unseen Quick workout demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)

   Exercise photos are excluded from the precache, and background warming covers the current plan and its substitutions. After losing signal, a user opening a Quick exercise outside that plan may have no demo, contrary to the offline requirement.

   **Exact fix:** Download the eligible demo frames for offline use after first load, expose whether the download is ready, and test an unseen Quick exercise outside the current plan after disconnecting.

3. **MINOR — STILL OPEN: An older saved dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)

   A rack saved before the two-decimal input restriction can contain a 3.125 lb dumbbell. Although the rack formatter now preserves that precision, set words and last-time cells still use the general formatter and can show **3.1 lb** for the saved 3.125 lb weight.

   **Exact fix:** Use exact-precision formatting for stored dumbbell weights in set, history and record displays. Reserve rounded output for values explicitly identified as approximate.

The traced load constructors retain the unit and relevant bar or machine base, plates, collars, side count and stack add-on in the saved load. Plate inventory records enabled **sizes**, not quantities; the inventory controls are outside the completed scope noted in PLAN.

This was a read-only source review. I did not run the app or tests, or reproduce the flows on a physical iPhone.