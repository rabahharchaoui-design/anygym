# Codex audit audit-theme-text-130-and-voiceover-20261207 (Dec 10 17:56, read only, from s4-run)

1. **MINOR — STILL OPEN — Plate removal may be hidden from VoiceOver.** [BarSvg.tsx:110](/Users/rabah/projects/anygym-codex-build2/src/components/load/BarSvg.tsx:110) gives the whole SVG an image role, while its plate-removal buttons are nested inside it at [line 148](/Users/rabah/projects/anygym-codex-build2/src/components/load/BarSvg.tsx:148). Image roles can flatten their descendants in the accessibility tree.

   **Counterexample to verify on iPhone:** With VoiceOver on, add a 45 lb pair and then a 25 lb pair. Swipe through the controls and try to find “Remove outermost 25 lb plate.” If the image exposes no child controls, the user must clear and rebuild the load or use Type it to remove that pair.

   **Fix and test:** Put a native, labeled removal button outside the SVG image role, or separate the image from its interactive controls. Add a test of the exposed accessibility tree and verify activation with VoiceOver on iPhone. **Existing coverage:** [plates.spec.ts:103](/Users/rabah/projects/anygym-codex-build2/tests/plates.spec.ts:103) checks the label attribute and a pointer tap; [codex-se-edit-finish.spec.ts:96](/Users/rabah/projects/anygym-codex-build2/tests/codex-se-edit-finish.spec.ts:96) finds it by role and taps it. Neither establishes what iPhone VoiceOver exposes.

This is a source-review finding; I could not verify VoiceOver or 130% rendering on a device. I did not run the test suite because its normal workflows write artifacts, and I changed no files.