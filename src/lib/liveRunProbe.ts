// PLAN 4.6c (1): whether the run engine holds a live run in memory. The engine is a separate
// download (the Run tab), so the update check cannot import it: the engine registers read-only
// questions here when it loads. Before that, no run can be in memory.

let probe: (() => boolean) | null = null;
let unsaved: (() => boolean) | null = null;

/** `fn`: a run is in memory. `notSaved`: its latest save failed, so storage does not have all of it. */
export function setLiveRunProbe(fn: (() => boolean) | null, notSaved: (() => boolean) | null = null): void {
  probe = fn;
  unsaved = notSaved;
}

/** True while a run is going in memory, saved or not (its first save may have failed), or counting down to GO (PLAN R6 3). */
export function liveRunInMemory(): boolean {
  return probe?.() ?? false;
}

/** True while a live run's latest save failed: a reload would lose what only memory has. */
export function runOnlyInMemory(): boolean {
  return unsaved?.() ?? false;
}
