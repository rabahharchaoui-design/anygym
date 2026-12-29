STATUS: NEW
Grok Build honesty audit, written Dec 29 14:27 at 16619ccc. A second opinion, not orders: SPEC.md wins.

I'll audit AnyGym for numbers, muscles, demos, and coach lines the app shows without evidence. First I'll read the spec, the plan, and the newest reports so I don't repeat findings already listed.

The last honesty pass already covered the voice pace mismatch and four muscle labels. I'll look at what landed after that, and at numbers the app still shows without a source.

The finish screen explains held time and dashed gaps. I'll check whether a stop-and-go run can still show a pace that doesn't match the distance, and whether any shown muscle is still a guess.

# Grok honesty audit

- MAJOR `src/lib/run/summary.ts:61` (shown at `src/screens/run/RunStats.tsx:27`, History at `src/screens/history/RunDetail.tsx:58`, the share card at `src/lib/run/poster.ts:76`, spoken at `src/lib/run/voice/events.ts:76`; the same metres make a false Best at `src/lib/run/summary.ts:101`): Run 180 m, stop at a light until auto-pause freezes the clock, then run on to about 360 m. The finish screen shows Time 2:01, Distance 0.36 km and Pace about 5:54/km. 0.36 km in 2:01 is 5:36/km. The extra metres are the leg off the stop: the tracker counts them in the distance and leaves them out of the pace, and the map has no dashed stretch. The note under the numbers only appears for held seconds or a dashed gap (`src/screens/run/RunSummary.tsx:54`), so nothing says why the three numbers disagree. The voice states them as one fact. On a longer run the same leg lands inside a kilometre: that kilometre is stored at 4:56 with no gap flag, the next kilometre at the same speed is 5:00, and the splits table marks 4:56 Best. The voice says "One kilometer. Four minutes, fifty six seconds. Pace five minutes." Smallest fix: when the shown distance is longer than the timed distance, say on the finish screen, in History and on the share card that the metres right after a stop are in the distance and not in the pace, and leave that pace out of the voice unless the voice says the same. Do not mark a split Best, and do not speak its clock next to a pace, when that kilometre contains metres with no time.
