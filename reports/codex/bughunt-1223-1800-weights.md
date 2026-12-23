STATUS: HANDLED by Claude Dec 23: one item, known and tracked (machine settings follow the exercise, not the physical machine): a product change, FOR G on the TF1 line; the other weight items of earlier hunts went live in checkpoint be902320.
1. **MAJOR — STILL OPEN: Machine settings follow the exercise, not the physical machine.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Two machines at the same gym used for the same exercise share settings even if their starting resistance, number of loaded sides, or stack increments differ. A cable exercise can also inherit a previously shared cable setting without confirmation. The app can consequently show and save a load calculated using the wrong machine’s settings.

   **Exact fix:** Give each physical machine a stable, gym-specific ID and let the user select it. Associate starting resistance, side count, stack increment, and saved loads with that ID. Require confirmation before applying an inherited setting.

The reviewed load constructors retain the unit, bar or machine base, plates, collars, side count, and stack add-ons in the saved load. Plate inventory represents enabled **sizes**, not quantities, so it cannot establish whether enough plates are physically available; the related inventory controls are not marked built.

Several findings in the earlier reports have since been fixed, including unconfirmed stack increments and the finish-screen best-set calculation, so they are omitted. This was a read-only source review; I did not run the app or tests or test on an iPhone. The required status command ran, but the read-only environment denied its attempt to write a log.