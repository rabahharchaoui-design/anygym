# Codex audit audit-theme-navigation-and-back-20261129 (Nov 29 16:15, read only, from s4-run)

1. **MINOR — STILL OPEN: Back navigation adds another screen to browser history.** [BackButton.tsx:34](/Users/rabah/projects/anygym-codex-build2/src/ui/BackButton.tsx:34), [AppShell.tsx:85](/Users/rabah/projects/anygym-codex-build2/src/components/AppShell.tsx:85)  
   From You, open Gyms and tap Back. Then use the browser or Android Back button: Gyms opens again, because the in-app Back pushed You onto history instead of leaving Gyms. The edge swipe does the same.  
   **Fix:** Pop the existing parent entry when it is the actual previous screen; use a safe replacement fallback for direct links. Add a test that opens Gyms, goes back using the app button or edge swipe, then uses browser Back and verifies that Gyms does not reopen.  
   **Existing coverage:** [monolith-m14.spec.ts:88](/Users/rabah/projects/anygym-codex-build2/tests/monolith-m14.spec.ts:88) checks the Gyms back button and browser Back after a subsequent tab switch, but not browser Back immediately after leaving Gyms.

2. **MINOR — STILL OPEN: Edge swipe exits a Quick workout deck instead of returning to its ideas.** [AppShell.tsx:19](/Users/rabah/projects/anygym-codex-build2/src/components/AppShell.tsx:19), [QuickScreen.tsx:259](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/QuickScreen.tsx:259)  
   Open Quick workout, select an idea, then swipe from the left edge. The app goes to Today; the deck’s Back button instead returns to the workout ideas.  
   **Fix:** Let the Quick deck handle the edge swipe with the same `backToIdeas` action as its Back button; retain the Today destination for the Quick ideas screen. Add a test for both stages.  
   **Existing coverage:** [premium-1.7e.spec.ts:71](/Users/rabah/projects/anygym-codex-build2/tests/premium-1.7e.spec.ts:71) tests edge-swipe completion and cancellation on another pushed screen; [verify-3.5b.spec.ts:299](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.5b.spec.ts:299) tests the deck’s Back button.

3. **MINOR — STILL OPEN: Adding equipment loses the route back to Quick workout.** [QuickScreen.tsx:255](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/QuickScreen.tsx:255), [GymEquipment.tsx:42](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/GymEquipment.tsx:42)  
   With too little equipment for a built workout, open Quick workout and tap **Add equipment**. After making a change, the Back button and edge swipe take you to the gym’s Settings page, rather than back to Quick workout where you started.  
   **Fix:** Carry the originating route into Equipment and use it for both back controls, with the gym page as the direct-link fallback. Add a test that changes equipment from Quick and returns to Quick.  
   **Existing coverage:** [quick-3.5a.spec.ts:152](/Users/rabah/projects/anygym-codex-build2/tests/quick-3.5a.spec.ts:152) checks that Add equipment opens the picker, but not the return journey.

These findings are based on read-only source review; I did not run the tests or reproduce them on a device.