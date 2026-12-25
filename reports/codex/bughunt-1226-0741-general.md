STATUS: HANDLED by Claude Dec 26 7:43 AM: four known items: 1 and 2 are product calls FOR G; 3 is fixed where a rack weight is picked; 4 is Codex job OBcityhistory, in its suite now.
1. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine. Two stations used for the same exercise can have different starting resistance, plate-side counts or stack increments but share an answer. An unanswered cable exercise can also inherit a shared answer. The displayed or saved load can therefore be wrong.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID; let the user select it; and associate its settings and saved loads with that ID. Require confirmation before applying an inherited cable setting. Earlier reports identify this as a product decision awaiting G.

2. **MAJOR — STILL OPEN: An unseen Quick exercise demo can be unavailable offline.**  
   [vite.config.ts](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, while background warming covers the current plan and its substitutions. After going offline, a user can select a Quick exercise outside that plan and find its form demo unavailable, contrary to SPEC §0.  
   **Exact fix:** Download eligible Quick demo frames for offline use, show download readiness and a retry action, and test an unvisited exercise outside the current plan after disconnecting.

3. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [format.ts](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a real **3.125 lb** dumbbell. The rack formatter preserves that value, but saved-set wording and Last time cells can show **3.1 lb**, misrepresenting the logged weight.  
   **Exact fix:** Use the exact rack-precision formatter for stored dumbbell weights in set, history and record displays; reserve rounding for values identified as approximate.

4. **MINOR — STILL OPEN: Changing a gym’s city changes historical city facts.**  
   [finishEarned.ts](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   The finish calculation assigns past sessions the gym’s *current* city. If the user edits that city, a later finish can incorrectly show or suppress a first-visit result.  
   **Exact fix:** Snapshot the city on the session when the workout starts or finishes, and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

This was a read-only source review. I did not run the app or tests, reproduce these cases on an iPhone, or verify small-phone layouts visually. The earlier VoiceOver coverage, stack-pin confirmation, cross-unit comparison and finish best-set findings are fixed in the current source and are not repeated above.