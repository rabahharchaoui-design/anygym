// PLAN POL2 (the owner's request of Dec 18, pass 2): button to progress. Work that ends inside the
// beat (BUSY.delayMs) never shows the bar, so a fast save does not flicker; longer work shows it until
// it ends. Pure timing, no React: ui/BusyLabel follows it.
import { BUSY } from './motion';

export type BusyGate = { update: (busy: boolean) => void; dispose: () => void };

/** Calls `set(true)` once work has run `delay` ms, `set(false)` the moment it ends. */
export function busyGate(set: (shown: boolean) => void, delay: number = BUSY.delayMs): BusyGate {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const stop = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  return {
    update(busy) {
      if (!busy) {
        stop();
        set(false);
        return;
      }
      if (timer === null) timer = setTimeout(() => set(true), delay);
    },
    dispose: stop,
  };
}
