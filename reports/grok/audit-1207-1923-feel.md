STATUS: HANDLED by Claude Dec 8: MAJOR GymSheet toast under the sheet is REAL (narrow), in open-bugs-1201.md
Grok Build feel audit, written Dec 07 19:40 at 0154795b. A second opinion, not orders: SPEC.md wins.

I'll audit the built iPhone feel against SPEC 13 and 23, starting with the project docs and the newest reports so I don't repeat findings.

The mobile checklist is loaded. Next I’ll read SPEC 13 and 23, what’s already built, and the latest audit reports.

Newest reports are from Dec 6–7. I’ll read those and the SPEC feel rules before looking at the built screens.

Previous feel reports are mostly clean. I’ll check the built UI for tap size, clipping, safe areas, hover, viewport height, input zoom, scroll traps, and reduced motion.

The last feel audit is stale relative to the gym-check work. I'll re-read the newest reports and the live gym-check path so any finding is new and has a real line.

# Grok feel audit

- MAJOR `src/components/gym/GymSheet.tsx:83` — On an iPhone, switch to a gym that was never confirmed, tap Looks right, and the save throws (the phone is out of storage, or the gym record is gone). The sheet stays on the check and the button stops showing it is busy. The only explanation, "Could not save that. Try again.", is sent to the page toast. That toast sits in the page (`z-index` 40) while the sheet is a body-level layer (`z-index` 50) and the open sheet marks the page inert, so the words never show and VoiceOver never reads them. Smallest fix: put that sentence on the check's own error line (`GymCheck.tsx` already reserves one for a failed equipment tap) while the sheet is open.
