STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: asks for no street-level tile requests, which contradicts SPEC 12.10 (OpenFreeMap tiles); also two waitForTimeout(2000). Needs G's decision, not a test.
# Codex tests job tfa-audit-audit-theme-security-and-privacy-20261130 on codex-build-tfa-audit-audit-theme-security-and-privacy-20261130-1130-1233 ( 1 file changed, 36 insertions(+))

Added [codex-tfa-map-privacy.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-map-privacy.spec.ts) for the report’s only MAJOR finding, **#1: run-area disclosure through map tile requests**. It covers both a live map and a saved run map, using synthetic locations and stubbed tile responses.

With expected-failure annotations temporarily removed, both tests failed for the reported reason on iPhone 15 and every other phone profile tested:

- Live map: `no street-level requests reveal the live run area` — received zoom-14 tile requests instead of an empty array.
- Saved run: `no street-level requests reveal the saved route area` — received zoom-12 tile requests instead of an empty array.

The annotations are restored. The expected-failure run reported **14 passed** across the phone profiles. No unit tests were added.

These tests enforce SPEC §0’s on-device data promise. As the report notes, that promise conflicts with §12.10’s OpenFreeMap requirement; a product decision to permit disclosed tile requests would require revisiting the assertions. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-map-privacy.spec.ts
  14 passed (1.1m)

Failures (first lines of each):
