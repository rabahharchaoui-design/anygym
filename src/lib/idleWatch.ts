// R10 (3): after a new version took over the page, the moments worth reading the activity again (so
// the one reload follows Finish or the run's end): a timer, coming back to the app, a Back or Forward,
// and every screen or activity change the app reports here. The app's router (HashRouter) moves with
// history.pushState, which never fires 'hashchange', so the app shell calls activityMoment() itself.
import type { IdleWatch } from './pwaUpdate';

/** How often the activity is read again while a takeover waits. */
export const WATCH_MS = 15_000;

const moments = new Set<() => void>();

/** A screen changed, or a workout or run began or ended (src/components/AppShell.tsx). */
export function activityMoment(): void {
  for (const tick of [...moments]) tick();
}

type Timers = { setInterval: (fn: () => void, ms: number) => number; clearInterval: (id: number) => void };
type Events = { addEventListener: (type: string, fn: () => void) => void; removeEventListener: (type: string, fn: () => void) => void };

/** The watch src/pwa.ts hands to takeoverReloader; `win` and `doc` are the page's window and document. */
export function idleWatch(win: Timers & Events, doc: Events, everyMs = WATCH_MS): IdleWatch {
  return (tick) => {
    const timer = win.setInterval(tick, everyMs);
    doc.addEventListener('visibilitychange', tick);
    win.addEventListener('popstate', tick);
    moments.add(tick);
    return () => {
      win.clearInterval(timer);
      doc.removeEventListener('visibilitychange', tick);
      win.removeEventListener('popstate', tick);
      moments.delete(tick);
    };
  };
}
