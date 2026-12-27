// Run start screen logic (PLAN 4.2, SPEC 12.1, 12.10). The front door of this folder. Pure.
//   goal.ts       run types, goals, picker values, what is remembered
//   gpsStatus.ts  the GPS chip: status and plain words
//   mapSource.ts  the tile host and the map data credit
//   format.ts    distance and pace as printed (the one place)
//   intervals.ts  interval presets, a custom set and the interval clock (PLAN 4.4)
//   voice/        the voice coach: the clip list, the sentences, the settings (PLAN 4.4)
//   live.ts      the live run: one state, one step at a time (PLAN 4.3)
//   liveClock.ts the time on the screen between two positions, and when it next changes (PLAN 4.4a)
//   liveNote.ts  the one line under the big number: paused, auto paused, GPS lost (PLAN 4.4f)
//   snapshot.ts  a live run written down and read back after the app closed
//   diag.ts      the run diagnostics log: every position and what the run did with it (PLAN 4.4d)
//   progress.ts  progress toward a Distance or Time goal
//   summary.ts   the finished row and the summary read from it
//   efforts.ts   best efforts along a stored run (PLAN 4.6)
//   records.ts   the personal records and the moments a run newly set
//   pausedOld.ts auto pauses and the effort math: an old row that auto paused sets no effort
//   city.ts      a first run in a stored city
//   ghost.ts     the result of a ghost race, when one was stored
//   privacy.ts   the share card's 200 m trim
//   poster.ts    the share card as a line and words
//   sharePicture.ts which picture may be shared: only the one made from the card on screen
//   gpx.ts       a run as a GPX file
//   heatmap.ts   every run in one city, as one route
//   routeGeo.ts  the route as map coordinates: solid pieces, dashed joins
//   hold.ts      press and hold (End, unlock) and what a locked screen allows
//   dim.ts       pocket mode dimming
//   mapStyle.ts   the dark map style in the app palette (imported by the lazy map only, not from here)
export * from './goal';
export * from './intervals';
export * from './voice/clips';
export * from './voice/compose';
export * from './voice/settings';
export * from './voice/events';
export * from './voice/schedule';
export * from './voice/speech';
export * from './gpsStatus';
export * from './mapSource';
export * from './format';
export * from './live';
export * from './replayGuard';
export * from './liveClock';
export * from './liveNote';
export * from './snapshot';
export * from './diag';
export * from './progress';
export * from './summary';
export * from './runNote';
export * from './efforts';
export * from './records';
export * from './pausedOld';
export * from './city';
export * from './ghost';
export * from './privacy';
export * from './poster';
export * from './sharePicture';
export * from './gpx';
export * from './heatmap';
export * from './hold';
export * from './dim';
export * from './routeGeo';
