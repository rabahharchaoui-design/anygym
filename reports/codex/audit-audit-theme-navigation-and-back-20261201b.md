# Codex audit audit-theme-navigation-and-back-20261201b (Dec 01 12:15, read only, from s4-run)

1. **MINOR — STILL OPEN — [AppShell.tsx:42](/Users/rabah/projects/anygym-codex-build2/src/components/AppShell.tsx:42).** Open **You → Gyms → a gym → Equipment**, then slowly swipe right from the left edge. The area revealed behind Equipment is blank; the gym screen appears only after the swipe completes. The same happens when swiping back from a gym to the Gyms list. `underFor` has no renderer for either parent.

   **Fix:** Render a non-interactive copy of the appropriate gym or Gyms screen beneath the swipe, passing the gym ID where needed. Add a test that pauses both gestures mid-drag and checks that the correct previous screen is visible.

   **Existing coverage:** [premium-1.7e.spec.ts:71](/Users/rabah/projects/anygym-codex-build2/tests/premium-1.7e.spec.ts:71) checks swipe completion and cancellation for a plan, but does not check the screen revealed during gym navigation.

This finding is based on source review; I did not run tests or reproduce it on a device. I inadvertently created `/tmp/anygym-nav-readonly.txt` during the audit. I left it in place because deleting it would also violate your read-only instruction.