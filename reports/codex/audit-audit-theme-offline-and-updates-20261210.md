# Codex audit audit-theme-offline-and-updates-20261210 (Dec 10 19:06, read only, from s4-run)

1. **MINOR — STILL OPEN — Badge pictures do not recover when the connection returns while the Badges screen is open.** [useCachedArt.ts:11](/Users/rabah/projects/anygym-codex-build2/src/ui/useCachedArt.ts:11)

   Clear the picture cache, go offline, and open Badges. The screen correctly shows fallback squares. Reconnect while staying on that screen: the hook does not listen for the `online` event, so the pictures remain missing until something causes a rerender or the screen is reopened. A picture that failed while the phone reported itself online can also remain suppressed by [BadgePicture.tsx:20](/Users/rabah/projects/anygym-codex-build2/src/ui/badges/BadgePicture.tsx:20).

   **Fix:** Subscribe to connectivity changes in `useCachedArt` and retry the image on reconnect, clearing its previous failure state. Add a test that opens Badges with an empty cache offline, reconnects without leaving the screen, and checks that the pictures appear.

   **Existing coverage:** [badge-art-m18d.spec.ts:304](/Users/rabah/projects/anygym-codex-build2/tests/badge-art-m18d.spec.ts:304) checks recovery after leaving and reopening Badges, but not while the screen remains open.

This finding is based on source and test inspection. I did not run the tests or reproduce it on a device; the test tooling can write files, and the audit was read-only.