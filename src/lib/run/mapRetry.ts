// When the run map asks again for what failed, its tile list or its tiles (SPEC 12.10). With Wi-Fi up
// and the internet down the phone says it is online, so no `online` event ever comes: the map asks by
// itself. Capped, so a run far from any signal spends next to nothing on it: 7 tries, after 20 s and
// then twice as long each time (about 42 minutes in all). Only a real change from offline to online
// starts the count over. Nothing is asked for while the page is hidden.
import { backoff } from '../reporting/transport';

export const MAP_TRIES = 7;
/** An `online` event this soon after a try, or while its answer is still awaited, asks for nothing more. */
const GUARD_MS = 5_000;
const ANSWER_MS = 60_000;

/** The wait before try `n` (0 is the first): the reports' own backoff from its third step, 20 s. */
const gap = (n: number) => backoff(n + 2);

export type MapRetry = {
  /** Something failed: one more try is planned, if none is and some are left. */
  failed: () => void;
  /** Everything the map shows has arrived. */
  worked: () => void;
  /** The phone says the signal is gone. */
  lost: () => void;
  /** The phone says the signal is back. */
  now: () => void;
  /** The page shows again: the try that came due while it was hidden. */
  shown: () => void;
  /** The map is gone. */
  stop: () => void;
};

type Phone = { online: () => boolean; hidden: () => boolean };
const PHONE: Phone = { online: () => navigator.onLine !== false, hidden: () => document.visibilityState === 'hidden' };

export function mapRetry(ask: () => void, phone: Phone = PHONE): MapRetry {
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let broken = false;
  /** A try came due while the page was hidden. */
  let waiting = false;
  let offline = !phone.online();
  let asking = false;
  let askedAt = -Infinity;

  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
    waiting = false;
  };
  const attempt = () => {
    stop();
    if (tries >= MAP_TRIES) return;
    if (!phone.online()) {
      // The `online` event asks again (now), nothing to spend before it.
      offline = true;
      return;
    }
    if (phone.hidden()) {
      waiting = true;
      return;
    }
    tries++;
    asking = true;
    askedAt = Date.now();
    ask();
  };
  const plan = () => {
    if (timer === undefined && !waiting && tries < MAP_TRIES) timer = setTimeout(attempt, gap(tries));
  };
  return {
    failed: () => {
      broken = true;
      asking = false;
      plan();
    },
    worked: () => {
      stop();
      tries = 0;
      broken = false;
      asking = false;
    },
    lost: () => {
      offline = true;
    },
    now: () => {
      const changed = offline;
      offline = false;
      if (!broken) return;
      if (changed) tries = 0;
      if (Date.now() - askedAt >= (asking ? ANSWER_MS : GUARD_MS)) attempt();
      else if (changed) {
        // Just asked: the next try is planned from the new count, not from the old, longer gap.
        stop();
        plan();
      }
    },
    shown: () => {
      if (waiting) attempt();
    },
    stop,
  };
}
