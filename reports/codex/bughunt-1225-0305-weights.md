STATUS: HANDLED by Claude Dec 25 3:32 AM: three known items: 1 and 2 are product calls FOR G; 3 is fixed where a rack weight is picked or shown in the rack (live), a logged set line still rounds (logged minor).
I found three issues in completed functionality that remain in the current source. All were reported previously.

1. **MAJOR — STILL OPEN: Machine settings can describe a different physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60), [equipment.ts:42](/Users/rabah/projects/anygym/src/db/equipment.ts:42)  
   Settings are keyed by exercise rather than physical machine. Two stations for the same exercise can therefore share a starting resistance, loaded-side count or stack increment despite being different. A cable exercise can also inherit a shared answer without confirmation. The app can show and save a load calculated for the wrong station.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID; let the user select it; associate its settings and saved loads with that ID; and require confirmation before applying an inherited cable setting. The earlier report records this as an owner decision awaiting resolution.

2. **MAJOR — STILL OPEN: An unseen Quick exercise demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the precache, while background warming covers the current plan and its substitutions. In a gym without signal, an unvisited Quick exercise outside that plan can lack its form demo.  
   **Exact fix:** Download eligible Quick demo frames for offline use, show download readiness and retry, and test an unvisited exercise outside the plan after disconnecting.

3. **MINOR — STILL OPEN: A saved dumbbell weight can be displayed as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a **3.125 lb** dumbbell. Although the rack formatter preserves that precision, saved-set wording and last-time cells use the general formatter and can show **3.1 lb**.  
   **Exact fix:** Use exact-precision formatting for stored dumbbell weights in set, history and record displays; reserve rounding for values labelled approximate.

The reviewed load constructors snapshot the unit, bar or machine base, plates, collars, side count and stack add-ons in the saved load. Pending plate selections are checked against the current unit and enabled plate **sizes**. Inventory does not record quantities, so it cannot establish whether enough physical plates are available; the related inventory controls are outside the completed scope.

The previously reported incomplete dumbbell-range bypass, missing “each side” in the plan viewer, and misleading plan-read empty state have fixes in the current source, so I have not repeated them.

This was a read-only source review, not an exhaustive proof of every weight path. I consulted recent reports and relevant archive entries, but did not read every report in the large archive. I did not run the app or tests, inject storage failures, or reproduce the flows on an iPhone. The status script was run in dry-run mode because its normal mode writes a log. No files were edited.