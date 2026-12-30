// When the run map asks for its tile list again after it failed (SPEC 12.10). With Wi-Fi up and the
// internet down the phone says it is online, so no `online` event ever comes: the map asks by itself.
// Capped, so a run far from any signal spends next to nothing on it: 7 tries, after 20 s and then
// twice as long each time (about 42 minutes in all), each one small request.
import { backoff } from '../reporting/transport';

export const MAP_TRIES = 7;

/** The wait before try `n` (0 is the first): the reports' own backoff from its third step, 20 s. */
const gap = (n: number) => backoff(n + 2);

export type MapRetry = {
  /** The map failed and still is: one more try is planned, if none is and some are left. */
  failed: () => void;
  /** The phone says the signal is back: asks at once, and the tries start over. */
  now: () => void;
  /** The map is whole again. */
  worked: () => void;
  /** The map is gone. */
  stop: () => void;
};

export function mapRetry(ask: () => void, online: () => boolean = () => navigator.onLine !== false): MapRetry {
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const reset = () => {
    stop();
    tries = 0;
  };
  return {
    failed: () => {
      if (timer !== undefined || tries >= MAP_TRIES) return;
      timer = setTimeout(() => {
        timer = undefined;
        // Offline for sure: the `online` event asks again (now), nothing to spend before it.
        if (!online()) return;
        tries++;
        ask();
      }, gap(tries));
    },
    now: () => {
      reset();
      ask();
    },
    worked: reset,
    stop,
  };
}
