STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: keep src/lib/__tests__/codex-tfa-feedback-privacy.test.ts (lowercase names in a report reach the phone alert, mask.ts:224-231); drop tests/codex-tfa-map-privacy.spec.ts (contradicts SPEC 12.10, waitForTimeout(2000)).
# Codex tests job tfa-audit-audit-theme-security-and-privacy-20261129 on codex-build-tfa-audit-audit-theme-security-and-privacy-20261129-1130-1224 ( 2 files changed, 57 insertions(+))

Wrote two expected-failure tests, one for each open MAJOR finding in the audit.

- **Finding 1 — map tile privacy:** [codex-tfa-map-privacy.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-map-privacy.spec.ts) checks requests while a synthetic run moves. Before marking it `test.fail`, all seven phone profiles failed with **“third-party tile URLs reveal the viewed area”**, showing coordinate-bearing tile URLs. The final expected-failure run passed on all seven profiles. The test uses stubbed tile responses and covers the live map; it does not cover reopening a saved route.

  SPEC §0 says location stays on the phone, while §12.10 calls for OpenFreeMap tiles. Those requirements need reconciliation.

- **Finding 2 — feedback notification privacy:** [codex-tfa-feedback-privacy.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/codex-tfa-feedback-privacy.test.ts) sends synthetic feedback through the Worker and inspects the mocked ntfy request. Before marking it `it.fails`, Vitest reported **“expected … not to contain 'alice smith'”**; the notification contained the full synthetic name and address. The final Vitest run passed with one expected failure.

No production files were changed, and no commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-map-privacy.spec.ts
  7 passed (1.0m)

Failures (first lines of each):

 Test Files  1 passed (1)
      Tests  1 expected fail (1)
   Start at  12:30:46
   Duration  128ms (transform 52%, tests 33%, import 12%, worker 4%)

