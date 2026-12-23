STATUS: HANDLED by Claude Dec 23: all four are known and tracked in reports/codex/open-bugs-1201.md (none new): items 1 and 2 are product calls FOR G (per-machine settings; downloading every demo for offline), items 3 and 4 are in the weekly minors batch.
I found four issues in completed functionality. Each was reported earlier and is **still open** in the current source. The review was read-only; I did not run the app or tests, or verify the flows on a physical iPhone.

1. **MAJOR — STILL OPEN: Machine settings can be applied to a different physical machine.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, and a cable exercise can inherit a previously shared cable setting. Two machines used for the same exercise can therefore share a starting resistance, side count, or stack increment even when they differ. The app can calculate and save the wrong load.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID and let the user select it. Associate its settings and saved loads with that ID; require confirmation before applying an inherited setting.

2. **MAJOR — STILL OPEN: An unseen Quick workout demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:22](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:22)  
   Exercise photos are excluded from the precache, while background warming covers the current plan and its substitutions. After losing signal, a user opening an unseen Quick exercise outside that plan can have no demo, contrary to SPEC §0’s offline requirement.  
   **Exact fix:** Download all eligible demo frames for offline use after first load and show whether that download is ready. Test an unseen Quick exercise outside the current plan after disconnecting.

3. **MINOR — STILL OPEN: An older saved dumbbell weight can display as a different number.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A rack saved before the two-decimal input restriction can contain a 3.125 lb dumbbell. The app retains that value but displays **3.1 lb**, so the user sees a different weight from the one saved.  
   **Exact fix:** Display stored, exact rack and load values at their actual precision. Reserve rounded formatting for values explicitly identified as approximate.

4. **MINOR — STILL OPEN: VoiceOver cannot read the Quick builder’s muscle coverage.**  
   [TimeMeter.tsx:28](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28), [MuscleMap.tsx:335](/Users/rabah/projects/anygym/src/components/muscles/MuscleMap.tsx:335)  
   The builder’s coverage map is hidden from assistive technology and has no text equivalent. A VoiceOver user cannot review which muscles their selected exercises cover.  
   **Exact fix:** Add an accessible text equivalent derived from the same confirmed coverage data. Update it after Add and Undo, and state when coverage is unknown.

Earlier reports also described lost sets during cross-context Finish, an interrupted Log without a warning, dropped unfinished runs on restore, and an update-takeover race. Current project notes or source identify those as fixed, so I have not repeated them as findings.