STATUS: HANDLED by Claude Dec 28: nothing new. Machine settings per station is on the open list for v1.1 (reports/codex/open-bugs-1201.md, Dec 27 line; it needs a stored-shape change).

1. **MAJOR — STILL OPEN: Machine settings can be used for a different physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Machine answers are keyed by exercise rather than by a physical machine. If a gym has two machines for the same exercise with different starting resistance, plate-side counts or stack increments, the second can use the first machine’s answer. A cable exercise can also inherit a shared cable setting without confirmation. The displayed and saved weight can consequently describe a different setup from the one the user lifted on.

   **Exact fix:** Give each physical station a stable gym-specific ID and let the user select it. Store starting resistance, side count and stack increment against that ID, and include the ID in saved loads. Ask for confirmation before applying an inherited cable setting.

The current load path snapshots the unit and relevant bar or machine base, plates, collars, side count and stack add-on in the saved load. I also checked the earlier reported rack-switching, cross-unit comparison and older dumbbell-display issues; I did not repeat them as findings here.

This was a read-only source review, not an exhaustive proof or a reproduction on an iPhone. I consulted the relevant earlier reports but did not read every file in the report archive or run the app or tests. No files were edited.