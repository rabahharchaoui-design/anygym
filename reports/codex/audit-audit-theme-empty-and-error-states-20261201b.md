# Codex audit audit-theme-empty-and-error-states-20261201b (Dec 01 22:25, read only, from s4-run)

1. **MAJOR — STILL OPEN — [UpNext.tsx:32](/Users/rabah/projects/anygym-codex-build2/src/screens/workout/UpNext.tsx:32).** After completing a Quick workout, a failed profile read counts as ready. The app then builds suggestions with an empty “go easy on” list. For example, save a preference to go easy on knees, complete a Quick workout, and make the profile read fail when Up next loads: the app can suggest an exercise that preference would exclude. A failed training-history read similarly becomes empty history.

   **Fix and test:** Check both reads for errors before generating suggestions. Show a retryable error and only offer suggestions once the required reads succeed. Add failure-injection tests for the profile and training-history reads, followed by successful retries; verify that knee-sensitive exercises remain excluded and recent training is considered.

   **Existing coverage:** [order-3.4a.spec.ts:286](/Users/rabah/projects/anygym-codex-build2/tests/order-3.4a.spec.ts:286) covers successful Up next suggestions and [order-3.4a.spec.ts:151](/Users/rabah/projects/anygym-codex-build2/tests/order-3.4a.spec.ts:151) covers a genuinely empty result, but not these read failures.

This finding is from source review; I did not inject the failure or run tests. No files were changed.