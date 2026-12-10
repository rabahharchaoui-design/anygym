# Codex audit audit-theme-numbers-units-and-rounding-20261210 (Dec 10 19:29, read only, from s4-run)

1. **MINOR — STILL OPEN — [efforts.ts:104](/Users/rabah/projects/anygym-codex-build2/src/lib/run/efforts.ts:104).** The fastest-mile calculation only starts an effort at a recorded GPS point. It can miss a faster mile that starts between points, so the Records screen can show a slower time than the runner achieved.

   **Counterexample:** Record a straight 1,700 m run with a point every 100 m: cover the first 1,600 m at 5 m/s and the final 100 m in 15 seconds. The code calculates about **5:21** for the fastest mile; interpolating the start as well as the finish gives about **5:16**.

   **Fix:** Consider intervals ending at each GPS point as well as those starting at each point, interpolating the opposite boundary. Add a regression test for the run above and assert a fastest-mile time of approximately 316.87 seconds. **Existing coverage:** [finish-4.6.test.ts:45](/Users/rabah/projects/anygym-codex-build2/src/lib/run/__tests__/finish-4.6.test.ts:45) checks constant-speed runs and a faster stretch beginning at a recorded point; it does not cover a fastest effort beginning between points.

This finding is based on source and test inspection. I did not run tests because their normal workflows can write files, and I did not change any files.