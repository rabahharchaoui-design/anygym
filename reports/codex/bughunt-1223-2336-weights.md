STATUS: HANDLED by Claude Dec 24 12:41 AM: item 3 (a reload after an update takeover while a set is still saving) is about my own fix of Dec 23, merged but not live: AGREE it was untested; a builder is closing it now before it ships. Item 2 as now worded needs two failures at once (the drafts write fails AND another tab finishes first) and ends with 'Could not save that set' on the row, values kept: no silent loss, left as is (the plain case is pinned by tf1-save-crossctx.test.ts). Items 1 and 4 are product calls FOR G; 5 and 6 are in the minors batch.
I found **six issues in completed functionality**. All were reported earlier and remain present in the current source. The first can make the app calculate and save a weight for different equipment than the user used.

1. **MAJOR — STILL OPEN: Machine settings identify the exercise, not the physical machine.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Two machines used for the same exercise share settings even if their starting resistance, loaded-side count, or stack increment differs. An unanswered cable exercise can also inherit a shared cable setting without confirmation. The displayed and saved load can consequently describe the other machine.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID and let the user select it. Associate its settings and saved loads with that ID, and require confirmation before applying inherited settings.

2. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [drafts.ts:132](/Users/rabah/projects/anygym/src/lib/drafts.ts:132), [workoutFinish.ts:79](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:79)  
   The row is marked locally before its submission is durably registered. If its draft mirror write fails and another context finishes before the journal entry is registered, Finish can miss the checked set; the later submission is rejected because the workout ended. This is a source-traced race, not a reproduced failure.  
   **Exact fix:** Admit Log under the same cross-context session coordination as Finish. While coordinated, verify the workout is active and durably register the submitted payload before acknowledging it. If registration fails, retain the values and report that the set was not saved. Cover the failed-write race with a test.

3. **MAJOR — STILL OPEN: Update recovery can discard an in-flight set or edit.**  
   [LazyScreen.tsx:176](/Users/rabah/projects/anygym/src/components/LazyScreen.tsx:176), [loadRetry.ts:14](/Users/rabah/projects/anygym/src/lib/loadRetry.ts:14)  
   After a new version takes over, “Try again” can reload during a workout without waiting for pending writes or checking that failed writes have a durable copy. If a set or edit exists only in memory at that moment, the reload can lose it. This failure combination is source-traced and needs failure-injection confirmation.  
   **Exact fix:** Before recovery reloads, stop new workout mutations, wait for in-flight writes, and verify that unresolved sets and edits have durable recoverable copies. If persistence fails, keep the page open and offer retry or an explicit choice.

4. **MAJOR — STILL OPEN: An unseen Quick workout demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, and background warming covers the current plan and its substitutions. A user who loses signal and opens an unseen Quick exercise outside that plan may have no demo, despite the spec’s offline requirement.  
   **Exact fix:** Download all eligible demo frames for offline use after first load, indicate when the download is ready, and test an unseen Quick exercise after disconnecting.

5. **MINOR — STILL OPEN: An older saved dumbbell weight can display as a different number.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A rack saved before the two-decimal input restriction can contain a **3.125 lb** dumbbell. The app retains that value but displays **3.1 lb**, so the number shown differs from the saved weight.  
   **Exact fix:** Display stored rack and load values at their actual precision. Reserve rounding for values explicitly labelled approximate.

6. **MINOR — STILL OPEN: VoiceOver cannot read Quick builder muscle coverage.**  
   [TimeMeter.tsx:28](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28)  
   The coverage map has no accessible text equivalent, so a VoiceOver user cannot review which muscles the selected exercises cover.  
   **Exact fix:** Provide text derived from the same confirmed coverage data, update it after Add and Undo, and state when coverage is unknown.

The reviewed load constructors retain the unit, bar or machine base, plates, collars, side count, and stack add-ons in saved loads. Pending plate selections are checked against the current unit and enabled plate sizes. Inventory tracks **plate sizes**, not quantities, so it cannot establish whether enough physical plates are available; the inventory controls themselves are listed as not built in PLAN.

This was a read-only source review, not an exhaustive proof of the weight paths. I checked recent reports and searched the archive for relevant prior findings; I did not read every report in the large archive. I did not run the app or tests or verify these flows on an iPhone. No files were edited.