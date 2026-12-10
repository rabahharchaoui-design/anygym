STATUS: HANDLED by Claude Dec 10: code review APPROVE (16 app lines: Undo restores only into an empty slot, inside one transaction; a pick shows Photo saved, replacing the Undo toast). NOT merged: its suite died after 4 minutes (web server timeout under load), so it needs RESULT: PASS for c0fefb46 and Grok review first; suite requeued
# Codex backup build of PLAN item TF1-photoundo
Branch: codex-build-TF1-photoundo-1210-1915 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-photoundo-1210-1915
Changes:  5 files changed, 81 insertions(+), 4 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  524 passed | 1 skipped (525);Tests  6034 passed | 117 expected fail | 2 skipped (6153);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: ? tests:  (4 min) RESULT: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-TF1-photoundo-1210-1915.txt.pw1) 
Tests: NOT FINISHED (see /Users/rabah/.config/anygym/codex-suite-codex-build-TF1-photoundo-1210-1915.txt.pw1)

## Codex notes
TF1 is fixed: a successful photo pick replaces the old Undo toast, and Undo restores the removed row only if the photo slot is still empty. The exact photo and timestamp survive an ordinary Undo and reload.

- **TF1:** [database regression tests](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/profilePhoto-you1.test.ts:78) and [phone spec](/Users/rabah/projects/anygym-codex-build/tests/you-name-photo-you1.spec.ts:237); fix in [profilePhoto.ts](/Users/rabah/projects/anygym-codex-build/src/db/profilePhoto.ts:24), [useYou.ts](/Users/rabah/projects/anygym-codex-build/src/hooks/useYou.ts:24), and [YouHeader.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/settings/YouHeader.tsx:37). The proof reproduced the overwrite before the fix; all related tests now pass.

The production build passed, as did all requested phone-spec batches. The full Vitest rerun passed: 524 files, 6,034 tests, with 117 existing expected failures. The first full run had ten unrelated timeouts under concurrent load; the two-worker rerun passed. No work remains unfinished, and no commit was made.