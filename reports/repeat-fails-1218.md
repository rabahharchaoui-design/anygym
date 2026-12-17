# Repeat fails, Dec 18 (diagnosis only, no edits)

## 3. (listed 2) tests/you-name-photo-you1.spec.ts:87 "no name and no photo"
Runs (iPhone 15, main checkout, current tree): 3 of 3 FAIL (deterministic). Other 10 tests in the file pass.
Assertion (spec line 94): expect(head).toEqual({ children: 1, attrs: ['class','data-giant','style'] })
  expected children: 1, received children: 2 (attrs equal). head = h1's parentElement child count.
Producer: src/screens/settings/YouHeader.tsx:80-82 passes <YouLevel /> as a child of <TopBar>; YouLevel.tsx always renders
  <p data-testid="you-level"> (aria-hidden and empty text when no XP data, but the element exists to hold its room).
Since when: 5.2 commit a4b45232 (Dec 15, "the You line under the name"), on branches build-5.2 and later. The test file was last
  touched Dec 9 (158a8023) and 5.2 did not touch it.
VERDICT: STALE TEST, confidence high. 5.2 changed the header block on purpose (PLAN 5.2 "one quiet line under the name").
  Smallest change: count only non-you-level children, e.g. in the evaluate: Array.from(h.parentElement.children).filter(c => c.getAttribute('data-testid') !== 'you-level').length, and keep attrs check.
  Intent "no circle, title still 'You'" still holds (the circle assertion at line 91 passed before line 94).

## 1. tests/theme-3.5t.spec.ts:185 "AA contrast on the glass" (100% iPhone 15/SE; 130% iPhone SE/320 floor)
Runs (main checkout, PW_NO_BUILD): each of the 4 alone (-g filter): 4 of 4 PASS. Whole file on iPhone SE with parallel workers
  (machine load average 17): 2 of 2 contrast tests FAIL (the other 6 pass). So load dependent, not deterministic.
Assertion: tests/helpers/contrast.ts:160 expect(r.problems,'WCAG AA text contrast').toEqual([]) (called from theme-3.5t.spec.ts:211, the
  finish screen step). Received (iPhone SE, this run):
    p._bigTitle_ypkw0_155 "Level up" 2.89:1 < 4.5:1 (rgb(163,166,171) on rgb(17,18,20))   (130%)
    p._bigTitle...         "Level up" 3.72:1 < 4.5:1                                       (100%)
  Earlier suite logs (.loop-tools/verify/s4-run.txt.pw1/pw2/pwb/pwbr) also show span. "Starter" 1.18 to 4.27:1 (rgb(255,255,255) on rgb(17,18,20)).
  The ratio differs every run with the same colours: it is a mid fade, not a wrong colour.
Elements: BigMoment title and caption, src/ui/celebrate/BigMoment.tsx (title "Level up", caption = levelName "Starter", from
  src/lib/xp/words.ts:43 levelUpMoment). Static colours: title colour var(--text-2) #a3a6ab (celebrate.module.css:155-157), caption/hero text
  white var(--text) #ffffff; background rgb(17,18,20) = --bg #111214. All from src/styles/tokens.css (lines 18, 36, 37).
  At rest: #a3a6ab on #111214 = 7.68:1, white on #111214 = 18.74:1, both need 4.5 (large text 3) and pass.
Cause: the test waits for [data-testid=finish-screen][data-phase=end] then 350 ms (helpers/contrast.ts:158) and checks. Since 5.2, a first
  workout (the seed) is a level up, and useLevelBig (src/screens/workout/finish/useFinishXp.ts:30-36) mounts the BIG overlay only AFTER
  phase==='end'. It fades in (motion, delay after landing), counts 660 ms, holds 340 ms, then fades out (BigMoment.tsx; BIG_COUNT_MS 660,
  BIG_HOLD_MS 340). The check lands inside its fade; the helper multiplies the text alpha by the element's effective opacity, hence 1.2 to 4.3:1.
Since when: 5.2, commit e3c30b01 (Dec 15, "the end of workout XP moment ... level up BIG once"). The test's own comment (R7 (9)) predates it
  and only waits for finish phase end.
VERDICT: STALE TEST (timing), confidence high. Not an app bug: the overlay is a deliberate transient (SPEC 17 level up BIG), settled colours
  pass. Smallest change: before the last checkContrast in the finish step add
  await expect(page.getByTestId('celebrate-big')).toHaveCount(0, { timeout: 15000 });  (overlay unmounts via onDone after SETTLE_MS).
  Alternative: a Reduce Motion context. Not determined: whether the same overlay also trips the 320 floor 130% in the suite (the log shows it did).

## 4. (listed 3) tests/verify-3.8b.spec.ts:224 "2 missed days card at 100% text" on Pixel 7
Runs (Pixel 7): 3 of 3 FAIL (deterministic). iPhone 15 passes (3.6 s) because its viewport (659 pt tall) is under the test's 800 guard, so
  the first screen check is skipped there; only Pixel 7 (innerHeight 839) runs it. 130% variant not in the failing list (check skipped for f != 1).
Assertion (spec 250 and 251, expect.soft, guard line 249 `f === 1 && viewportSize().height > 800`):
  "first screen: Resume bottom 865.7 vs tab bar top 783": Expected <= 783, Received 865.7 (Restart: same, 865.7).
  Measured: coach card y 707, h 174.2 (bottom 881.7); buttons y 818, h 48; capsuleTop 783; vh 839; scrollY 0.
  The scrolled check (lines 254-259) passes: resumeB 588.7 <= 783 after scrolling. Buttons are 48 high, wide, heading and one line pass.
Producer: Today order in src/screens/TodayScreen.tsx: DayCard, then line 302 <WeekGoal ...> (src/screens/today/WeekGoal.tsx, row min-height
  calc(var(--tap) + var(--space-5)*2) = 48 + 48 = 96 pt, WeekGoal.module.css:8), then line ~307 <CoachCard> (the missed days card). The ring row
  pushes the card down by 96 pt: without it the buttons would end at 865.7 - 96 = 769.7 <= 783 (passes by 13 pt), which is why it passed
  before 5.1.
Since when: 5.1, commit 01da6fd2 (Dec 13) merged in 0dba14e1 (Dec 14 20:23, "Today shows one swap line and a count so Start stays on the
  first screen"). Already failing in .loop-tools/verify/fix-deps-1216.txt.still (Dec 16) and every suite since. The check itself dates from
  M17 (90ce12be, Nov 27).
SPEC: no SPEC line requires the missed days card above the fold (grep "missed" SPEC.md: only the "Welcome back" rule, line 446). The rule
  is a tester/Codex finding from 3.8b round 2 (reports/session-3.md line 30), 5.1 kept only Start on the first screen.
VERDICT: STALE TEST, confidence medium (it is a product call whether a missed-days decision card should sit above the week ring; nothing in SPEC says so).
  Smallest test change: raise the guard at spec line 249 so it stops covering 839 pt (e.g. `> 960`), or assert the first screen only for
  Resume's top (m.resume.y < m.capsuleTop) and keep the scrolled check. App alternative (not needed): render CoachCard before WeekGoal in
  TodayScreen.tsx when card kind is missed_days.

## 2. (listed 4) tests/verify-1.1.spec.ts "1.1 verify: network, shots, break" on iPhone SE
Runs (iPhone SE, PW_NO_BUILD, machine load average about 17): 3 runs, 2 FAIL, 1 PASS (not deterministic).
Assertion (spec line 55): expect(errors).toEqual([]) ; received
  "pageerror /localhost:4751/anygym/assets/maplibre-gl-worker-Dlv-oLtU.js due to access control checks."  (expected [])
  and the fixture errorTrap (tests/fixtures.ts:429, SPEC 13.3) reports the same single pageerror.
Producer: the MapLibre worker script, loaded same-origin by the Run tab: src/screens/run/RunMapGl.tsx:6 (`...maplibre-gl-worker.mjs?worker&url`)
  and :15 setWorkerUrl(workerUrl); maplibre creates the Worker when the map starts. The test taps 20 random tabs (spec line 41-43) and does
  6 goBack/goForward, so the Run tab is entered and left while the worker fetch is in flight; WebKit then reports the aborted same origin
  fetch as a pageerror "<url> due to access control checks". No page code made that request. It is the same WebKit quirk as the SW update
  check that fixtures.ts:155-162 and SW_UPDATE_CHECK (line 185) already allowlist for sw.js only (Bugs4, Dec 13); the worker URL is not allowlisted.
Since when: the message appears in verify logs from the Dec 17 evening suite (merge-prs-1217.txt.pw1, 4 times, also in tabbar-m19b on iPhone 15)
  and not in fix-deps-1216 (Dec 16); every later suite has it. No commit between those touched RunMapGl.tsx, vite.config.ts or src/pwa.ts
  (last RunMapGl change Nov 22; Run files last changed Dec 11). The tab preload commit f135a4ad (History chunk, Dec 17 22:03) is AFTER that
  suite so it is not the start. What made it start: not determined (more chunks fetched at once after the Dec 14-17 merges plus a busy machine is the
  likely cause; Chromium does not show it).
VERDICT: FLAKY/ENVIRONMENT (WebKit, load, aborted worker fetch on tab change), confidence medium. Real users see no error; nothing breaks.
  Smallest fix in tests/fixtures.ts: allow exactly this message like SW_UPDATE_CHECK, e.g. /^pageerror:? (?:https?:)?\/{1,2}(?:localhost|127\.0\.0\.1):\d+\/anygym\/assets\/maplibre-gl-worker-[\w-]+\.js due to access control checks\.$/ , applied both in `unexpected()` and to the test's own `errors` list (spec line 55 is a separate local collector, it needs the filter too).
  Note the two reporters differ: the local list prints "pageerror /url", the fixture prints "pageerror: /url".

## Summary
1 contrast (4 projects): STALE TEST (timing), 5.2 e3c30b01, Level up BIG overlay; wait for celebrate-big to be gone. Passes alone, fails under load.
2 you-name-photo: STALE TEST, 5.2 a4b45232, header now has a second child (YouLevel p). 3 of 3 fail.
3 verify-3.8b Pixel 7: STALE TEST (product call), 5.1 01da6fd2/0dba14e1 week ring adds 96 pt above the missed days card. 3 of 3 fail.
4 verify-1.1 SE: FLAKY/ENVIRONMENT, maplibre worker pageerror in WebKit, 2 of 3 fail.
Nothing was edited in the repo; logs are /tmp/rf-*.log.
