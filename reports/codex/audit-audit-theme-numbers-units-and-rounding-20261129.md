# Codex audit audit-theme-numbers-units-and-rounding-20261129 (Nov 29 16:20, read only, from s4-run)

1. **MAJOR — STILL OPEN: Auto-pause time can inflate running records.** [src/lib/run/efforts.ts:24](/Users/rabah/projects/anygym-codex-build2/src/lib/run/efforts.ts:24)

   With auto-pause on, run 5 km and stop at a traffic light long enough for the clock to pause. The tracker excludes the stopped time, but the record calculation uses the difference between GPS timestamps, including that stop. The fastest 5 km record can therefore be slower than the moving time; ghost comparisons use the same calculation.

   **Fix:** Store enough timing information to exclude paused time from efforts. Where the time or distance across a resumed leg is unknown, break the eligible effort instead of inventing a time. Add a test that runs a known 5 km route with a long auto-pause and checks both the record and ghost result. Existing [effort tests](/Users/rabah/projects/anygym-codex-build2/src/lib/run/__tests__/finish-4.6.test.ts:44) cover steady routes and GPS gaps, but not auto-pause.

2. **MINOR — STILL OPEN: Fastest-effort search can miss the fastest start point.** [src/lib/run/efforts.ts:96](/Users/rabah/projects/anygym-codex-build2/src/lib/run/efforts.ts:96)

   The search tries starts only at recorded GPS points. For example, cover the first 20 m in 10 seconds, then 4,990 m in 998 seconds. The fastest 5 km starts halfway through the first leg and takes 1,003 seconds. Starting at the first point takes 1,006 seconds; starting at the next point leaves less than 5 km. The app reports the slower effort.

   **Fix:** Also consider starts interpolated so an effort ends at each recorded point. Add this route as a regression test expecting 1,003 seconds. The existing [fastest-stretch test](/Users/rabah/projects/anygym-codex-build2/src/lib/run/__tests__/finish-4.6.test.ts:54) covers a faster section beginning at a recorded point, but not an interpolated start.