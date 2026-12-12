# Codex audit audit-theme-offline-and-updates-20261212 (Dec 12 18:44, read only, from s4-run)

1. **MINOR — STILL OPEN — A reconnect can leave the run voice pack partly downloaded.** [warmAcrossPageHide.ts:19](/Users/rabah/projects/anygym-codex-build2/src/hooks/warmAcrossPageHide.ts:19)

   Open Run while the voice pack is downloading. If the connection drops and returns while a download request is still pending, the `online` event is ignored because the save is still running. If that request then fails, no retry starts until another `online` or `pageshow` event. On a later offline run, missing clips fall back to the phone’s voice.

   **Fix:** Remember a reconnect received during a save and, if that save ends incomplete, run one retry after it settles. Add a test that fires `online` before a pending save resolves with failures and checks that exactly one retry starts.

   **Existing coverage:** [warmAcrossPageHide-4.4b.test.ts:78](/Users/rabah/projects/anygym-codex-build2/src/hooks/__tests__/warmAcrossPageHide-4.4b.test.ts:78) checks reconnect after a failed save has already settled; it does not cover reconnect while the save is still pending.

This is a source audit; I did not run tests or reproduce the timing on an iPhone. No files were changed.