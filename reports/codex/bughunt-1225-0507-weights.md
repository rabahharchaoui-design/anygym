STATUS: HANDLED by Claude Dec 25 7:12 AM: three known items: 1 and 2 are product calls FOR G; 3 is fixed where a rack weight is picked or shown (live), a logged set line still rounds (logged minor).
I found three issues in completed features. All were reported earlier and remain open in the source reviewed.

1. **MAJOR — STILL OPEN: Machine settings can belong to a different physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60), [equipment.ts:42](/Users/rabah/projects/anygym/src/db/equipment.ts:42)  
   Settings identify an exercise rather than a physical machine. Two machines used for the same exercise can therefore share a starting resistance or loaded-side count even when they differ. An unanswered cable exercise can also inherit a shared stack setting. The app can show and save a load calculated using another station’s settings. The earlier report records this as a product decision awaiting G.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID; let the user select it; associate its settings and saved loads with that ID; and require confirmation before applying an inherited cable setting.

2. **MAJOR — STILL OPEN: An unvisited Quick exercise demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, and background warming covers the current plan and its substitutions. Without a connection, a Quick exercise outside that plan can open without its form demo if the user has not visited it before.  
   **Exact fix:** Download eligible Quick exercise frames for offline use, show download readiness and retry, and test an unvisited exercise outside the plan after disconnecting. The earlier report records this as a product decision awaiting G.

3. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a **3.125 lb** dumbbell. The rack formatter preserves that value, but saved-set wording and last-time cells use the general formatter and can display **3.1 lb** as though it were exact.  
   **Exact fix:** Use exact-precision formatting for stored dumbbell weights in set, history and record displays; reserve rounding for values labelled approximate.

The reviewed load constructors snapshot the unit, bar or machine base, plates, collars, side count and stack add-ons in the saved load. Pending plate selections are checked against the current unit and enabled plate **sizes**. Inventory does not record quantities, so the app cannot establish whether enough physical plates are available; the related inventory controls are outside the completed scope.

This was a read-only source review, not an exhaustive proof of every weight path. I consulted relevant earlier reports, but did not read every report in the large archive, run the app or tests, or reproduce the flows on an iPhone. No files were edited.