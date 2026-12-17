STATUS: HANDLED by Claude Dec 18: AGREE to check both MAJORs (chart words for weighted bodyweight lifts and for dumbbell totals): fix in progress on fix-chart-words; minors wait for the weekly batch.
Grok Build honesty audit, written Dec 17 22:44 at e1319a3c. A second opinion, not orders: SPEC.md wins.

I'll start with the spec, the plan, and the newest audit reports so I only judge what's already built and don't repeat known findings.

The newest honesty reports and the spec rules come next, so I can audit only the gaps they have not already named.

The last honesty pass already filed the bodyweight coach lines. I'll check what landed after that and look for numbers the app still cannot back up.

HOW1, the history charts, and equipment weights landed after the last honesty pass. I'll read those paths and the newest reports so I only report new cases.

The audit is still open. I’ll finish the unread surfaces—Plank muscles, chart wording, calendar marks, and rest estimates—then write only new findings.

# Grok honesty audit

- MAJOR `src/screens/history/lift/LiftCharts.tsx:57`: Log a weighted pull-up as +45 lb × 8 on two different days and open that lift’s Charts. The workout list and the Heaviest record both say “+45 lb × 8”. Best weight’s point and its axis say “45 lb”, because `metricText` in `src/screens/history/lift/liftWords.ts:18` prints the added pounds with `formatWeight`. That reads as a 45 lb lift. Smallest fix: when the charted lift is bodyweight, print Best weight with the leading plus from `weightWords`.
- MAJOR `src/screens/history/lift/LiftCharts.tsx:17`: Log dumbbell bench for 3×10 at 50 lb each, on two days, and open Charts. Best weight is 50 lb and Total lifted is 3,000 lb, because a pair’s total counts both dumbbells (50 × 2 × 10 × 3). The line under every chart says “Weights are one dumbbell.” That sentence describes the 3,000 lb as one dumbbell. Smallest fix: keep “Weights are one dumbbell.” on Best weight only, and on Total lifted say the total counts both dumbbells.
