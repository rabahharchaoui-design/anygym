Codex brief for PLAN item 7.4, written Dec 17 20:22 at commit 86969729. SPEC.md wins if they disagree; code may have moved since.

# PLAN 7.4 implementation brief

**Scope:** [PLAN.md:146](/Users/rabah/projects/anygym/PLAN.md:146) calls for a design polish pass across every screen: spacing, type, motion, empty states and reduced motion, with before/after screenshots. M7 already removed the old Titanium Glass direction; this is a **Monolith consistency pass**, not a redesign or a rebuild of completed features.

## 1. SPEC and acceptance checks

- [SPEC §0](/Users/rabah/projects/anygym/SPEC.md:7): preserve honest data, exact weight math, offline use, one clear primary action and thumb-friendly portrait use.
- [SPEC §8](/Users/rabah/projects/anygym/SPEC.md:223): audit all five tabs and their subordinate screens, plus onboarding, workout and finish.
- [SPEC §10](/Users/rabah/projects/anygym/SPEC.md:251): use graphite, Inter, ice blue, square corners, hairlines and the existing token system.
- §10: use tabular numerals; scale the type hierarchy and spacing fluidly down to 320 px.
- §10: avoid glass, blur, shadows, gradients and decorative surfaces; retain safe-area padding and 16 px minimum input text.
- [SPEC §13.1–13.2](/Users/rabah/projects/anygym/SPEC.md:336): plain language, a useful next step in empty states, immediate press feedback, quick transitions and reduced-motion crossfades.
- [SPEC §13.3–13.4](/Users/rabah/projects/anygym/SPEC.md:360): no console errors, clipping, horizontal scrolling or obstructed controls; support 130% text and the full device matrix.
- [SPEC §13.5](/Users/rabah/projects/anygym/SPEC.md:380): the active set and its primary action remain usable on one SE-height screen.
- [SPEC §20.0](/Users/rabah/projects/anygym/SPEC.md:498): the Monolith boards override older **visual** descriptions; preserve workout behavior.
- [SPEC §23](/Users/rabah/projects/anygym/SPEC.md:593): use shared controls and motion; read the three local design skills named there before building.
- §23.4: capture before/after screenshots and recordings on SE and 17 Pro Max; ux-critic must score the result at least 8/10.
- Treat SPEC’s separate **§7.4 time budget** as existing functionality to preserve, not the definition of PLAN item 7.4.
- For conflicting target sizes, use the stricter §0/§13 minimum of **48 pt**, and §23’s **56 pt** for primary buttons.

## 2. Files and implementation

- Begin with an inventory of routes in [src/App.tsx](/Users/rabah/projects/anygym/src/App.tsx:56), including nested screens, dialogs, loading, error and empty states.
- Capture a baseline before editing; classify each finding by screen, state, device, severity and applicable SPEC rule.
- Use the existing audit at [reports/monolith/gap-list.md](/Users/rabah/projects/anygym/reports/monolith/gap-list.md:1) as history, then verify against the current app.
- Read [.design-ref/skills/frontend-design/SKILL.md](/Users/rabah/projects/anygym/.design-ref/skills/frontend-design/SKILL.md), plus the Emil and mobile-native skills named in §23.
- The frontend skill explicitly defers to a pinned brief: retain SPEC’s Inter, capital section labels and Monolith direction where its general advice differs.
- [src/styles/tokens.css](/Users/rabah/projects/anygym/src/styles/tokens.css): change shared type, spacing or motion tokens only when the audit establishes a cross-screen defect.
- [src/styles/base.css](/Users/rabah/projects/anygym/src/styles/base.css) and [src/styles/transitions.css](/Users/rabah/projects/anygym/src/styles/transitions.css): address shared viewport, focus or transition defects at their source.
- [src/ui/Button.tsx](/Users/rabah/projects/anygym/src/ui/Button.tsx:36) and `Button.module.css`: reuse `Button` and `buttonLook`; fix shared button sizing or press states there.
- [src/ui/Sheet.tsx](/Users/rabah/projects/anygym/src/ui/Sheet.tsx:50) and its CSS: fix shared sheet fit, scrolling or reduced-motion issues without replacing `Sheet`.
- [src/ui/EmptyState.tsx](/Users/rabah/projects/anygym/src/ui/EmptyState.tsx:22): reuse `EmptyState`; adjust presentation centrally if several states need the same fix.
- [src/components/LoadError.tsx](/Users/rabah/projects/anygym/src/components/LoadError.tsx) and [src/ui/Skeleton.tsx](/Users/rabah/projects/anygym/src/ui/Skeleton.tsx): retain distinct error and loading states.
- [src/ui/motion.ts](/Users/rabah/projects/anygym/src/ui/motion.ts:6): reuse `DUR`, `SPRING`, `motionFor` and reduced-motion variants; avoid new one-off timings.
- [src/ui/nav.ts](/Users/rabah/projects/anygym/src/ui/nav.ts:138): preserve `withTransition`, `useNav` and navigation interruption behavior.
- [src/components/AppShell.tsx](/Users/rabah/projects/anygym/src/components/AppShell.tsx:55), its CSS and [src/ui/TabBar.tsx](/Users/rabah/projects/anygym/src/ui/TabBar.tsx): fix shared tab, safe-area and resume-bar collisions.
- [src/screens/TodayScreen.tsx](/Users/rabah/projects/anygym/src/screens/TodayScreen.tsx) and `src/screens/today/*.module.css`: audit fresh, planned, active and failed-read states.
- [src/screens/intake/IntakeScreen.tsx](/Users/rabah/projects/anygym/src/screens/intake/IntakeScreen.tsx) and `src/screens/intake/*.module.css`: audit long choices, keyboard, scroll and bottom actions.
- [src/screens/quick/QuickScreen.tsx](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx): audit selection, review, empty choices, gestures and reduced-motion transitions.
- [src/screens/plans/PlansScreen.tsx](/Users/rabah/projects/anygym/src/screens/plans/PlansScreen.tsx) and `src/screens/plans/PlanViewer.tsx`: audit lists, detail, long names and unavailable content.
- [src/screens/workout/WorkoutScreen.tsx](/Users/rabah/projects/anygym/src/screens/workout/WorkoutScreen.tsx), `DayList.tsx`, `ExerciseView.tsx` and adjacent CSS: prioritize the active set and fixed controls.
- [src/screens/workout/finish/FinishScreen.tsx](/Users/rabah/projects/anygym/src/screens/workout/finish/FinishScreen.tsx): audit small and large totals, loading, errors and celebration.
- [src/screens/run/RunScreen.tsx](/Users/rabah/projects/anygym/src/screens/run/RunScreen.tsx) and `src/screens/run/`: cover start, countdown, live stats/map, pause, lock, summary and sheets.
- [src/screens/HistoryScreen.tsx](/Users/rabah/projects/anygym/src/screens/HistoryScreen.tsx) and `src/screens/history/`: cover empty, calendar, detail, exercise charts and run records.
- [src/screens/SettingsScreen.tsx](/Users/rabah/projects/anygym/src/screens/SettingsScreen.tsx) and `src/screens/settings/`: include gyms, equipment weights, import, badges and their sheets.
- Change individual screen CSS and markup **only where baseline evidence identifies a defect**; do not create duplicate controls.
- Add a folder only if needed, keep files small, split touched files over 400 lines without behavior changes, and update [src/MAP.md](/Users/rabah/projects/anygym/src/MAP.md) for any new folder.
- Builder’s report: record findings, decisions, before/after image paths, recordings, test results and remaining real-phone checks.

## 3. Data model and migration

- **No data-model or Dexie migration is needed** for a presentation-only pass.
- Do not alter [src/db/schema.ts](/Users/rabah/projects/anygym/src/db/schema.ts:163), saved record shapes, workout state or backup format to achieve visual consistency.
- Current schema declares versions through 13; if a separately justified change truly requires storage, stop and scope it explicitly.
- Any approved schema change must be additive and test opening the preceding version with every saved set retained.

## 4. Edge cases and handling

- **Short screen and large text:** allow setup content to scroll; keep the active set and primary action visible without covering them with fixed bars.
- **Long names and huge values:** wrap or scale within bounds; never truncate a value or label needed to act.
- **130% text:** measure after layout; use `largestTextExact` so inherited text is not accidentally scaled repeatedly.
- **Safe areas:** test the SE and Pro Max independently; account for the home indicator, tab bar, resume bar and sheet footer.
- **Empty versus failed read:** never turn a database error into “no data”; retain retry and existing safety blocks.
- **Contextual empty states:** provide a meaningful next action where possible; for exercise history, a route back to training must not falsely imply a history exists.
- **Reduced motion:** replace movement with a fade while retaining state changes, focus, gesture completion and immediate taps.
- **Rapid input:** preserve transition interruption, sheet stacking and double-tap protections; animation must never delay saving a set.
- **Live run:** do not obscure GPS-loss, pause, lock or hold-to-end feedback; test map and stats separately.
- **Offline and unavailable art:** retain honest placeholders and existing cached behavior; never invent a demo or muscle.
- **Accessibility:** check actual hit boxes, accessible names, contrast and focus, including controls rendered inside sheets.
- **Shared CSS risk:** a token or shared-control adjustment can regress screens that were already polished; rerun their existing tests and inspect both sizes.

## 5. Tests and evidence

- Vitest: extend [src/styles/__tests__/colorGuard.test.ts](/Users/rabah/projects/anygym/src/styles/__tests__/colorGuard.test.ts) only if a new token rule needs enforcement; assert no off-token colors.
- Vitest: retain `radiusGuard.test.ts` and `monolithGlass.test.ts`; assert no newly introduced forbidden rounding, glass, blur or shadows.
- Vitest: add focused tests for any changed pure motion or navigation decision, including reduced-motion selection and interrupted transitions.
- Avoid snapshotting CSS or writing tests that only duplicate implementation; existing style guards already cover much of the foundation.
- Playwright: add `tests/design-polish-7.4.spec.ts`, using the guarded `tests/fixtures` imports and existing helpers.
- Run it on **iPhone SE** and **iPhone 17 Pro Max** WebKit projects from [playwright.config.ts](/Users/rabah/projects/anygym/playwright.config.ts:13).
- Exercise fresh onboarding → Today → workout → finish; assert primary controls are visible, reachable and do not overlap.
- Exercise Plan, Quick, Run, History and You, including nested screens and representative sheets; assert no horizontal overflow.
- Seed long exercise names, three-digit weights, long durations and empty data; assert necessary text and actions remain visible.
- Repeat representative screens at 130% with [tests/helpers/largeText.ts](/Users/rabah/projects/anygym/tests/helpers/largeText.ts:25); assert no clipping or covered action.
- Emulate `reducedMotion: 'reduce'`; assert navigation, sheet dismissal, Quick changes and workout logging still complete without spatial animation.
- Test empty History and exercise history, plus a failed read; assert truthful text and the correct next action or retry.
- Test rapid open/back, double Log and sheet dismissal; assert no duplicate set, stuck overlay or lost navigation.
- Capture console errors and unhandled rejections throughout the journeys; fail on either.
- Use [tests/helpers/auditShot.ts](/Users/rabah/projects/anygym/tests/helpers/auditShot.ts:10) and existing audit journeys for paired, same-state baseline and final screenshots.
- Review screenshots visually; screenshots alone cannot prove contrast, tap behavior or motion quality.
- Run relevant existing Monolith, Quick, workout, History, run and settings specs; use `npm run check` and `npm run pw -- <spec>`.
- Run the full SPEC matrix at the gate, including 320 px and Android; record SE/Pro Max videos and obtain the ux-critic pass.

## 6. Risks and existing conflicts

- M7 already made 7.4 a consistency pass; broad visual rewrites could undo tested Monolith work.
- SPEC §23’s general shared-element language predates the board override in §20.0; follow the current board for appearance and preserve behavior.
- SPEC asks for 48 pt controls in §0/§13 but says 44 pt in §23; target the stricter size where applicable.
- The frontend skill’s general preference against all-caps labels conflicts with SPEC §10; SPEC wins.
- `ExerciseHistory` currently supplies an `EmptyState` without an action; confirm a sensible action in context during the audit.
- Item 7.3’s offline/performance gate is still open; avoid growing the initial bundle or treating this pass as completion of that item.
- The current checkout is `s4-run` with unrelated dirty report files; the builder must preserve them and follow the ownership rules in [docs/who-does-what.md](/Users/rabah/projects/anygym/docs/who-does-what.md).
- `npm run status` reported a running full suite, but could not write its log under the read-only sandbox. No files were edited, and no implementation tests were run for this brief.