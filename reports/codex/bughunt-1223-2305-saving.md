1. **MAJOR — STILL OPEN: A cross-context Finish can miss a Log when its draft mirror write fails.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [drafts.ts:132](/Users/rabah/projects/anygym/src/lib/drafts.ts:132), [workoutFinish.ts:79](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:79)

   The checked row is held immediately in the logging context, but its IndexedDB mirror is asynchronous. If that mirror write fails and another context finishes before the Log journal is registered, Finish’s transaction cannot see the submission. Its preliminary check can also miss it when that context holds an older hydrated draft copy. The workout can finish without the tapped set; the later Log is rejected because the workout ended.

   The recent two-context test covers a successful mirror transaction, so it does not settle this failed-write case. This timing is source-traced and needs failure-injection confirmation.

   **Fix:** Admit a Log under the same cross-context session coordination as Finish. Under that coordination, verify the workout is active and durably register the submitted payload before acknowledging it. If registration fails, keep the values visible and report that the set was not saved. Provide coordination across contexts even when Web Locks is unavailable.

2. **MAJOR — STILL OPEN: The update recovery reload can discard an in-flight set or edit.**  
   [LazyScreen.tsx:176](/Users/rabah/projects/anygym/src/components/LazyScreen.tsx:176), [loadRetry.ts:15](/Users/rabah/projects/anygym/src/lib/loadRetry.ts:15), [useLogRow.ts:67](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:67)

   The earlier update finding has a recovery path now: after takeover, Try again reloads a missing screen during a workout. However, that reload does not wait for the workout’s in-memory write queue or check whether failed writes are durable. For example, if localStorage is unavailable and a Log’s IndexedDB draft and journal writes have not committed, reloading can destroy the only copy of the submitted set. A failed edit held only in memory has the same risk.

   **Fix:** Before a takeover recovery reload, stop new workout mutations, wait for in-flight writes, and verify that every unresolved Log and edit has a durable recoverable copy. If persistence fails, keep the current page open and give the user a retry or explicit choice instead of reloading. Test takeover during delayed and failed draft, journal, and edit writes.

The earlier finding about an interrupted Log returning without a warning is fixed in this checkout: the workout now reports the failed save and offers retry. I traced the other requested paths through their source, including delete tombstones, Undo recovery, Finish, and startup reconciliation; I did not find another issue I could substantiate confidently. These findings were not reproduced with injected failures or on a physical iPhone, so this audit does not prove every interruption safe. No files were edited.