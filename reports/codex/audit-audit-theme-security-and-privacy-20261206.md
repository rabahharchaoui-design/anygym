# Codex audit audit-theme-security-and-privacy-20261206 (Dec 06 20:46, read only, from s4-run)

1. **MAJOR — STILL OPEN — A problem report can expose personal details to a third-party notification service.** [mask.ts:228](/Users/rabah/projects/anygym-codex-build2/src/lib/reporting/mask.ts:228), [push.ts:15](/Users/rabah/projects/anygym-codex-build2/workers/anygym-api/src/push.ts:15)

   **Counterexample:** Send a problem report whose first line is `alice smith at 14 oak street: timer froze`. The name and address pass through the mask, and the Worker sends that line to ntfy when notifications are configured.

   **Fix and test:** Use fixed notification text with only the report number and sanitized screen; keep the user’s words in the report itself. Add a Worker test that sends this example and asserts that the ntfy request contains none of the message.

   **Existing coverage:** [mask.test.ts:11](/Users/rabah/projects/anygym-codex-build2/src/lib/reporting/__tests__/mask.test.ts:11) tests capitalized names, phone numbers and email addresses. It does not cover lowercase names and addresses in feedback notifications. This issue was also recorded in an older, November 29 audit; it remains in the code.

This was a read-only source review. I did not run the app or tests.