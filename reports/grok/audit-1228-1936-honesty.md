STATUS: HANDLED by Claude Dec 28: the one MAJOR is fixed on s4-run (fix-voice-held, tester PASS): when a run holds seconds from before its track, the kilometre and finish cues say the clock time and leave the pace out; a run with no held time sounds exactly as before (358 cues on 72 runs compared). No new clips, nothing saved changes.
Grok Build honesty audit, written Dec 28 19:43 at b6d831f7. A second opinion, not orders: SPEC.md wins.

I'll audit honesty against the spec: read the core docs and the newest reports first, then check only the built surfaces for numbers, muscles, demos, and coach lines the app cannot back up.

The last honesty pass left those four moves as a product decision. I'll read the spec rules and the code that changed since that report, and look only for new claims the app cannot back up.

The location-off run now keeps those seconds in the clock and out of the pace. I'll check whether the voice still states both as if they describe the same effort, and whether any other shown claim is new.

# Grok honesty audit

- MAJOR `src/hooks/runEngine.ts:369` (the same pairing at `src/lib/run/voice/events.ts:38`, spoken at `src/lib/run/voice/compose.ts:108`): Location is off for 30 seconds, then you allow it and run a clean kilometre at about 5:33. The finish screen shows Time 6:03, Distance 1.00 km and Pace 5:33/km, and the note under them says the first 30 seconds are in the time and not in the pace. The voice says "One kilometre. Six minutes, three seconds. Pace five thirty-three," and at the end "Run finished. One kilometre. Six minutes, three seconds. Pace five thirty-three per kilometre," with no such line. One kilometre at 5:33 is 5:33, not 6:03. The splits table shows the kilometre's own 5:33. Smallest fix: speak the time the pace is built from (the clock minus the held seconds, and a split's own seconds without the time before the track), or speak the full clock and leave the pace out unless the voice also says those seconds are not in the pace.
