# Codex audit audit-theme-gps-and-runs-20261203 (Dec 03 15:19, read only, from s4-run)

1. **MINOR — STILL OPEN — [src/lib/gps/estimate.ts:69](/Users/rabah/projects/anygym-codex-build2/src/lib/gps/estimate.ts:69).** The position estimate subtracts longitudes without wrapping them at 180°. For example, a run crossing the 180th meridian from `179.99999°` to `-179.99999°` moves only a few meters, but the estimate treats it as nearly a full trip around the Earth. The fixes can then be rejected or cause the estimate to restart, losing part of the recorded route and distance.

   **Fix and test:** Wrap the longitude difference to `[-180°, 180°]` before converting it to local meters, and normalize longitude when converting the estimate back. Add a tracker test with successive, plausible fixes across the meridian in both directions; assert that they remain continuous and add the expected small distance.

   **Existing coverage:** The GPS tests cover ordinary tracks, jumps and gaps, but I found no test for crossing the 180th meridian.

This finding is based on source review. I did not run the app or tests, or reproduce it on a phone; no files were changed.