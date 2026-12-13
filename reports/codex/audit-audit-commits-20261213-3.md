# Codex audit audit-commits-20261213-3 (Dec 13 06:01, read only, from s4-run)

1. **MINOR — STILL OPEN — commit `6539fe9c`, `tests/quick-gestures-q4.spec.ts:59`.** The test skips whenever `data-up` is absent, including if a regression disables up-swipe removal on every screen. In that case, the removal tests can all skip instead of failing. Add a fixture with a page known to fit, assert that `data-up` is present, and run the removal assertions without a conditional skip.

2. **MINOR — STILL OPEN — commits `6539fe9c` and `0cf1fa4d`, `tests/quick-3.5a.spec.ts:185`, `tests/quick-gestures-q4.spec.ts:59`, and `tests/quick-motion-q6.spec.ts:428`.** These touched files are 674, 440, and 428 lines respectively. CLAUDE.md requires a file over 400 lines to be split when next touched. Split each into focused test files, keeping their existing assertions and coverage.

The review was read-only; I did not run tests because the test suite can write reports and screenshots.