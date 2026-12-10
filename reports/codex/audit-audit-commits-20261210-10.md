# Codex audit audit-commits-20261210-10 (Dec 10 20:31, read only, from s4-run)

1. **MINOR — STILL OPEN — Touched files remain over 400 lines.** CLAUDE.md requires splitting any file over 400 lines when it is next touched. For example, commit `78f79716` changed `tests/verify-3.6f.spec.ts:324`, but the file is now 900 lines. Split that test file into smaller files without changing its coverage. The same rule applies to:

   - `b3cc8357`: `tests/critic-1.7e.spec.ts:102` (540 lines), `tests/workout.spec.ts:193` (409 lines).
   - `db218c8e` and `b3cc8357`: `tests/fixtures.ts:213` (455 lines).
   - `69df5526`, `b3cc8357`, and `bf4eb308`: `tests/four-bugs-m19a.spec.ts:252` (432 lines).
   - `22161abd`: `tests/verify-1.7j-t.spec.ts:409` (412 lines).
   - `9c99ec56`: `tests/verify-3.4.spec.ts:49` (530 lines), `tests/verify-3.5a.spec.ts:309` (591 lines).
   - `78f79716`: `tests/verify-3.8b.spec.ts:503` (650 lines).

2. **MINOR — STILL OPEN — `830fbcb3`, `tests/quick-empty-fs1.spec.ts:13`.** This adds a local helper that performs the same read-all-sizes-then-scale operation as the existing `largestTextExact` helper in `tests/helpers/largeText.ts`. For example, a correction to how inherited line heights are scaled would need to be made in both places. Remove the local helper and import `largestTextExact` instead.