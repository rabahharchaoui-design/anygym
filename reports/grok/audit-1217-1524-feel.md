STATUS: HANDLED by Claude Dec 17: AGREE on the MAJOR (chart taps pick a later workout): fix in progress on fix-chart-tap, with the 320 wide calendar MINOR; other minors wait for the weekly batch.
Grok Build feel audit, written Dec 17 15:33 at 5d62e3e7. A second opinion, not orders: SPEC.md wins.

I'll audit the built iPhone feel against SPEC 13 and 23, starting with the spec, the plan, and the newest reports so I don't repeat findings already listed.

The newest feel reports and SPEC sections 13 and 23 are next, so the audit stays on built behavior and skips findings already filed.

The Dec 15 feel audit and the Dec 16 motion report are the baseline. I'll read those, then check the built UI for new tap, clip, safe-area, and motion problems.

# Grok feel audit

- MAJOR `src/ui/LineChart.tsx:46`: On an iPhone 15, open History and records for a lift done a few times a week and tap an earlier dot on the strength chart. The line above names a later workout. Each point is its own 44 pt button (`src/ui/LineChart.module.css:79`), later buttons paint on top, and a few days apart is closer than 22 pt, so the dot you see sits inside the newer button. Use one control on the plot and select the nearest point.
- MINOR `src/screens/history/HistoryCalendar.module.css:43`: On the 320-wide floor, open History and tap a marked day near its edge. The day is about 39 pt wide, so the tap can land on the next day and scroll to the wrong workout. The seven columns share the page after 24 pt of padding on each side (`src/components/AppShell.module.css:29`). Pull the calendar out to the screen edges so each day is at least 44 pt wide, and keep the 44 pt height.
- MINOR `src/ui/TopBar.module.css:65`: On a 320-wide phone, open Barbell Back Squat's History and records and scroll to the charts. The bar shows "Barbell B…" while the right side is empty. The compact title is capped at the screen width minus 224 pt and does not wrap. Fit it to the space between the real back button and the trailing control, shrinking it the way the large title already does.
