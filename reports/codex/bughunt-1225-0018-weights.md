STATUS: HANDLED by Claude Dec 29: nothing new; every item is a repeat on the open list (reports/codex/open-bugs-1201.md) or already fixed (the unit change keeps the dumbbell rack, live Dec 28).

I found four issues in completed functionality. Two can cause the app to offer weights that have not been established for the equipment in use. The findings are based on source review; I did not run the app or tests or reproduce the flows on an iPhone.

1. **MAJOR — STILL OPEN: Machine settings do not identify the physical machine.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, so two machines used for the same exercise share a starting resistance, side count or stack increment even if they differ. A cable exercise can also inherit a shared cable answer without confirmation. The app can calculate and save a weight using another station’s settings.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, associate its settings with that ID, and save the ID with the load. Ask for confirmation before applying an inherited cable setting.

2. **MAJOR — STILL OPEN: Changing a gym’s unit replaces its confirmed dumbbell rack with a preset.**  
   [equipment.ts:100](/Users/rabah/projects/anygym/src/db/equipment.ts:100), [gyms.ts:102](/Users/rabah/projects/anygym/src/db/gyms.ts:102)  
   For example, changing a full gym from lb to kg replaces its edited rack with a 2–50 kg rack in 2 kg steps. The picker can then offer and save weights that the gym does not have. This behavior was noted in the earlier open-bugs report.  
   **Fix:** Mark the rack as needing confirmation after a unit change and block rack-based selection until the user enters or confirms the new range. Do not treat the preset as verified equipment.

3. **MAJOR — STILL OPEN: An unseen Quick exercise’s demo can be unavailable offline.**  
   [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache; background warming covers the current plan and its substitutions. If the user goes offline and opens a previously unseen Quick exercise outside that plan, its demo may be unavailable.  
   **Fix:** Cache eligible demo frames for offline use after first load, indicate when they are ready, and test an unseen Quick exercise after disconnecting.

4. **MINOR — STILL OPEN: A saved dumbbell weight can be displayed as a different weight.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96)  
   A legacy rack can contain a **3.125 lb** dumbbell. The saved load retains that value and the wheel can show it, but set wording and last-time cells can display **3.1 lb**.  
   **Fix:** Use exact-precision formatting for stored dumbbell weights throughout set, history and record displays; label rounded conversions as approximate.

The traced load constructors snapshot units, bar or machine starting weight, plates, collars, side count and stack add-ons in saved loads. Pending plates are checked against the gym’s enabled sizes. Inventory tracks **sizes, not quantities**, so it cannot establish whether enough physical plates are available; I have not counted that limitation as a defect because the spec describes size toggles and PLAN leaves their controls unfinished.

The earlier reports’ direct gym-check range bypass, unconfirmed selection of a new stack pin, cross-unit comparison asymmetry and finish-screen best-set finding have corresponding fixes in the current source, so I excluded them. No files were edited.