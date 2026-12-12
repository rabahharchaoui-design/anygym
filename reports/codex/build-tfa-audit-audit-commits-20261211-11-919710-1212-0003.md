STATUS: HANDLED by Claude Dec 12: APPROVED tests only, merged into s4-run Dec 12
# Codex tests job tfa-audit-audit-commits-20261211-11-919710 on codex-build-tfa-audit-audit-commits-20261211-11-919710-1212-0003 ( 1 file changed, 26 insertions(+))

Added [codex-tfa-quick-remove-swap-undo.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-quick-remove-swap-undo.spec.ts) for the report’s only MAJOR finding, **#1**. It checks that Undo restores a removed Quick workout exercise while preserving a later swap. The test is marked as an expected failure and names the report and finding.

The expected-failure run passed on all three profiles the phone runner used. A diagnostic run without the marker failed at the intended assertion on iPhone 15, iPhone SE, and iPhone 17 Pro Max:

```text
Error: expect(received).toEqual(expected) // deep equality
- "Barbell_Bench_Press_-_Medium_Grip"
+ "barbell-incline-bench-press"
```

The received deck restored the pre-swap incline press in place of the swapped exercise. Existing tests cover immediate removal undo and a separate Hide → Swap → Undo path, but not this sequence. No unit tests were added, and no commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-quick-remove-swap-undo.spec.ts

Failures (first lines of each):
