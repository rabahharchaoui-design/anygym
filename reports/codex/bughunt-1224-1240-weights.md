1. **MAJOR — STILL OPEN: Machine settings identify the exercise, not the physical machine.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Two machines used for the same exercise share settings even if their starting resistance, loaded sides or stack increments differ. Cable exercises can also inherit a shared cable setting without confirmation. The app can therefore show and save a weight calculated for a different station. The earlier report notes that this product change awaits G’s decision.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID; let the user select it; save that ID with each load; and associate its settings with that ID. Require confirmation before applying an inherited cable setting.

2. **MAJOR — STILL OPEN, partial fix: An unrelated equipment change bypasses the incomplete dumbbell-range check.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [Steps.tsx:269](/Users/rabah/projects/anygym/src/screens/intake/Steps.tsx:269)  
   The earlier reported direct confirmation path is now blocked. But after clearing a range field, tapping any other equipment tile resets `unfinished` to false while the incomplete field stays visible and the old rack remains saved. “Looks right” becomes available again; the workout picker can offer the old rack’s weights. This sequence is source-traced, not device-reproduced.  
   **Exact fix:** Clear `unfinished` only when dumbbells are turned off or their fields are reset, or derive it directly from the current range-field validity. Keep confirmation disabled while visible rack input is incomplete.

3. **MAJOR — STILL OPEN: An unseen Quick exercise demo can be unavailable offline.**  
   [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, and background warming covers the current plan and its substitutions. After losing signal, opening an unseen Quick exercise outside that plan can leave the user without its demo.  
   **Exact fix:** Download eligible demo frames for offline use after first load, show when the download is ready, and test an unseen Quick exercise after disconnecting.

4. **MINOR — STILL OPEN: A saved dumbbell weight can be displayed as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96)  
   A legacy rack can contain a **3.125 lb** dumbbell. The wheel preserves that precision, but set wording and last-time cells use the general formatter and can show **3.1 lb** for the saved 3.125 lb weight.  
   **Exact fix:** Use exact-precision formatting for stored dumbbell weights in set, history and record displays; reserve rounding for values explicitly labelled approximate.

The weight paths reviewed snapshot the unit, bar or machine base, plates, collars, side count and stack add-ons in saved loads. Pending plates are checked against the current unit and enabled sizes. Plate inventory tracks sizes rather than quantities; PLAN identifies inventory controls as unfinished, so I have not reported that omission.

This was a read-only source review, not an exhaustive proof of every weight path. I checked earlier reports and current code, but did not run the app or tests or reproduce the flows on an iPhone. No files were edited.