// PLAN PERF1: what one screen change looks like from inside the page, frame by frame. Armed before a
// tap; from the tap's pointerdown it samples every animation frame for a window and reports: tap to
// real content, how long a skeleton or a blank (or the lazy screen's plain wait page) was on screen
// before it, the longest gap between two frames, the view transition's length, and how many screen
// layers (the shell's <main>) were mounted. Everything is timed with performance.now() in the page,
// so Playwright's own round trips never count.
import type { Page } from '../fixtures';

export type SwitchResult = {
  /** Tap to the first frame whose screen shows real content (-1: never inside the window). */
  contentMs: number;
  /** Time a skeleton was on screen before the content. */
  skeletonMs: number;
  /** Time the screen was blank (no text) or the lazy screen's wait page before the content. */
  blankMs: number;
  /** The longest gap between two frames from the tap until the screen settled. */
  longestFrameMs: number;
  /** The view transition's length (0: none, a tab switch has none). */
  transitionMs: number;
  /** Screen layers mounted by this change. */
  mounts: number;
  /** Frames of the new screen that did not show the content yet (0: it was there in its first frame). */
  emptyFrames: number;
  /** Frames of the new screen that matched the `stale` probe (old data on screen). */
  staleFrames: number;
};

/** Installed with page.addInitScript before the app loads. */
export function installSwitchProbe(): void {
  type Frame = { t: number; content: boolean; skeleton: boolean; blank: boolean; moved: boolean; stale: boolean };
  type Rec = { start: number; end: number };
  const w = window as unknown as { __sw: { vts: Rec[]; mains: number; results: unknown[]; arm: (src: string, windowMs: number, staleSrc?: string) => void } };
  const p = { vts: [] as Rec[], mains: 0, results: [] as unknown[], arm: (_src: string, _ms: number, _stale?: string) => undefined as void };
  w.__sw = p;
  type Start = (cb: () => unknown) => { finished: Promise<void> };
  const doc = document as unknown as { startViewTransition?: Start };
  const orig = doc.startViewTransition;
  if (typeof orig === 'function') {
    doc.startViewTransition = function (cb: () => unknown) {
      const rec = { start: performance.now(), end: 0 };
      p.vts.push(rec);
      const t = orig.call(document, cb);
      const end = () => (rec.end = performance.now());
      t.finished.then(end, end);
      return t;
    };
  }
  const watch = () =>
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.matches('main[data-scroller]')) p.mains++;
    }).observe(document, { subtree: true, childList: true });
  watch();
  p.arm = (src: string, windowMs: number, staleSrc = 'return false') => {
    // eslint-disable-next-line no-new-func
    const seen = new Function('main', src) as (main: Element) => boolean;
    // eslint-disable-next-line no-new-func
    const old = new Function('main', staleSrc) as (main: Element) => boolean;
    const from = location.href;
    // A new screen: the shell drew a new page layer (or, outside the shell, the address changed). A
    // frame between the tap and React's commit still shows the old screen: not counted as empty.
    let layer0: Element | null = null;
    const state = (t: number): Frame => {
      // The shell's page, or the whole page for a screen drawn outside the shell (the workout, Finish).
      const main = document.querySelector('main[data-scroller]') ?? document.getElementById('root') ?? document.body;
      const wait = !!main.querySelector('[data-testid="screen-wait"]');
      const text = (main.textContent ?? '').trim().length;
      const layer = document.querySelector('main[data-scroller]');
      const moved = layer ? layer !== layer0 : location.href !== from;
      return { t, content: !wait && seen(main), skeleton: !!main.querySelector('[data-skeleton]'), blank: wait || text === 0, moved, stale: old(main) };
    };
    document.addEventListener(
      'pointerdown',
      () => {
        const t0 = performance.now();
        const mains0 = p.mains;
        layer0 = document.querySelector('main[data-scroller]');
        const frames: Frame[] = [state(t0)];
        const tick = () => {
          const t = performance.now();
          frames.push(state(t));
          if (t - t0 < windowMs) return void requestAnimationFrame(tick);
          const first = frames.findIndex((f) => f.content && !f.skeleton);
          const until = first < 0 ? frames.length - 1 : first;
          let skeletonMs = 0;
          let blankMs = 0;
          for (let i = 0; i < until; i++) {
            const d = frames[i + 1]!.t - frames[i]!.t;
            if (frames[i]!.skeleton) skeletonMs += d;
            else if (frames[i]!.blank) blankMs += d;
          }
          const vt = p.vts.find((v) => v.start >= t0 - 2);
          const vtEnd = vt ? (vt.end || t) : t0;
          const contentAt = first < 0 ? t : frames[first]!.t;
          const settleAt = Math.max(contentAt, vtEnd) + 50;
          let longest = 0;
          for (let i = 1; i < frames.length && frames[i - 1]!.t <= settleAt; i++) longest = Math.max(longest, frames[i]!.t - frames[i - 1]!.t);
          p.results.push({
            contentMs: first < 0 ? -1 : contentAt - t0,
            skeletonMs,
            blankMs,
            longestFrameMs: longest,
            transitionMs: vt ? vtEnd - vt.start : 0,
            mounts: p.mains - mains0,
            emptyFrames: frames.slice(1, first < 0 ? undefined : first).filter((f) => f.moved).length,
            staleFrames: frames.filter((f) => f.moved && f.stale).length,
          });
        };
        requestAnimationFrame(tick);
      },
      { capture: true, once: true },
    );
  };
}

/** Arms the probe, runs the tap, waits out the window and returns what the change looked like. */
export async function measureSwitch(page: Page, act: () => Promise<void>, contentSrc: string, windowMs = 1200, staleSrc?: string): Promise<SwitchResult> {
  const before = await page.evaluate(({ src, ms, stale }) => {
    const sw = (window as unknown as { __sw: { results: unknown[]; arm: (s: string, m: number, o?: string) => void } }).__sw;
    sw.arm(src, ms, stale);
    return sw.results.length;
  }, { src: contentSrc, ms: windowMs, stale: staleSrc });
  await act();
  await page.waitForFunction((n) => (window as unknown as { __sw: { results: unknown[] } }).__sw.results.length > n, before, { timeout: windowMs + 15_000 });
  return page.evaluate((n) => (window as unknown as { __sw: { results: SwitchResult[] } }).__sw.results[n]!, before);
}

/** Content probes: the body of `(main) => boolean`, true once the screen's real content is drawn. */
export const CONTENT = {
  today: `return !!main.querySelector('[data-testid="day-card-title"],[data-testid="build-card"],[data-testid="quick-card"]')`,
  plan: `return !!main.querySelector('[data-testid="plan-line"]') && main.querySelector('[data-testid="plan-line"]').textContent.trim().length > 0`,
  run: `return !!main.querySelector('[data-testid="run-start"],[data-testid="run-going"]')`,
  history: `return !!main.querySelector('[data-testid="history-row"]')`,
  you: `return !!main.querySelector('[data-testid="settings-badges"]')`,
  historyDetail: `return !!main.querySelector('[data-testid="history-set"]')`,
  lift: `return !!main.querySelector('[data-testid="lift-history"]')`,
  badges: `return !!main.querySelector('[data-testid="badges-grid"]')`,
  gyms: `return !!main.querySelector('[data-testid="gyms-list"]')`,
  gym: `return !!main.querySelector('[data-testid="detail-equipment"]')`,
  quick: `return !!main.querySelector('[data-testid="target-rows"]')`,
  workout: `return !!main.querySelector('[data-testid="workout-title"]')`,
  finish: `return !!main.querySelector('[data-testid="finish-sets"],[data-testid="finish-screen"]')`,
} as const;
