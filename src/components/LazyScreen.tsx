import { Component, lazy, Suspense, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type LazyExoticComponent, type MutableRefObject, type ReactNode } from 'react';
import { appActivity } from '../pwa';
import { retryLoad, WRITES_WAIT_MS } from '../lib/loadRetry';
import { safeToReload } from '../lib/reloadSafe';
import { pageFilesGone } from '../lib/pwaUpdate';
import { holdTransition, transitionRunning } from '../ui/nav';
import { LoadError } from './LoadError';
import { afterPageReturn, pageLeaving } from '../ui/pageLeaving';
import { TopBar } from '../ui/TopBar';
import { BackButton } from '../ui/BackButton';
import { Skeleton } from '../ui/Skeleton';
import { boxAfter, fadeInAfter, ghostSkeleton, SEEN_MS, type Box } from '../ui/Reveal';
import styles from './LazyScreen.module.css';

/** Screens read what they need from the URL, so a lazy screen takes no props. */
type Load = () => Promise<ComponentType>;

/**
 * PLAN PB2: a pushed screen (no tab bar under it) keeps its own bar on the load error, so there is
 * always a way back: its title and the Back it would have had. `bare`: the screen opens outside the
 * shell, so its load error pads its own sides.
 */
type Bar = { title: string; back: { to: string; label: string }; bare?: boolean };

/**
 * PLAN PB1: a screen kept out of the first download. Its chunk is fetched when the screen opens
 * (or earlier with preload()), and is in the service worker precache like every other chunk, so it
 * opens with no signal after the first visit. While it loads the page stays plain graphite (no
 * spinner, nothing that could flash on a fast switch). A failed fetch (no signal before the app was
 * saved) shows the usual load error with Try again, never a blank screen.
 */
/**
 * PLAN 7.3: the workout logger's own file. A workout is open while it fails (Start made it), so the
 * usual rule (no reload under a workout) would only ever ask again in place, which WebKit answers
 * with the same failure for the life of the page: the logger could never open. The workout is
 * saved as it goes and a reload brings it back exactly (golden 7), so with signal and no run
 * active, Try again reloads; a run still blocks it.
 */
type Options = { reloadsUnderWorkout?: boolean };

export function lazyScreen(load: Load, bar?: Bar, options: Options = {}): { Screen: ComponentType; preload: () => Promise<boolean> } {
  let made: ComponentType | null = null;
  // PLAN PB2: the screen once its file is here (a preload or an earlier open). It is then drawn in
  // the same commit as the tap, exactly as when it was in the first download: no wait frame.
  let loaded: ComponentType | null = null;
  const found = (C: ComponentType) => ((loaded = C), { default: C });
  const fetchScreen = () =>
    load().then(
      found,
      // The page is going away (a reload, a new address, the app to the background): the browser
      // cancelled the fetch. Not a missing file, so no load error flashes and nothing is logged.
      // Should the page come back in the same visit, it asks once more, then shows the screen or the
      // load error with Try again: never the waiting page for good (Grok PWA audit Dec 20).
      (cause: unknown) => (pageLeaving() ? afterPageReturn().then(() => load().then(found, (again: unknown) => Promise.reject(new ScreenLoadError(again)))) : Promise.reject(new ScreenLoadError(cause))),
    );
  const current = () => (made ??= lazy(fetchScreen));
  const reset = () => {
    made = null;
  };
  function Screen() {
    const [attempt, setAttempt] = useState(0);
    // Chosen once per attempt, so a file that lands while the screen is open never remounts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const C = useMemo(() => loaded ?? current(), [attempt]);
    // PLAN POL1: the wait page's placeholder, when it was on screen, hands over to the screen (ui/Reveal).
    const handoff = useRef<Handoff | null>(null);
    return (
      <LoadBoundary key={attempt} bar={bar} onRetry={() => retryFile(() => { reset(); setAttempt((n) => n + 1); }, options.reloadsUnderWorkout ?? false)}>
        <Suspense fallback={<Wait bar={bar} handoff={handoff} />}>
          <Arrived handoff={handoff} />
          <C />
        </Suspense>
      </LoadBoundary>
    );
  }
  // Never rejects (a warm-up fails quietly): true once the file is here, false when it could not be fetched.
  const preload = (): Promise<boolean> =>
    load().then(
      (C) => {
        loaded = C;
        return true;
      },
      () => false,
    );
  return { Screen, preload };
}

/**
 * A part of a screen kept out of its screen's file (the History calendar). `waiting` shows while it
 * loads. If its file cannot be fetched (no signal before the app had saved itself, a dropped
 * connection) the part is simply left out: nothing is thrown, so the screen around it works fully,
 * no app wide error and no crash report. The next time the screen opens, the file is asked for
 * again; WebKit keeps a failed module for the life of the page, so on an iPhone the part comes back
 * at the next app open. A page that is going away (a reload mid fetch) stays silent, as lazyScreen.
 */
export function lazyPart<P extends object>(load: () => Promise<ComponentType<P>>, waiting: ReactNode): ComponentType<P> {
  type Made = LazyExoticComponent<ComponentType<object>>;
  let made: Made | null = null;
  const Left = () => null;
  const own = (C: ComponentType<P>) => ({ default: C as ComponentType<object> });
  const leftOut = () => ({ default: Left as ComponentType<object> });
  const fetchPart = () =>
    load().then(
      own,
      () => {
        made = null;
        // A page going away stays silent; back in the same visit, it asks once more, else the part
        // is left out (Grok PWA audit Dec 20: never the waiting stand-in for good).
        if (pageLeaving()) return afterPageReturn().then(() => load().then(own, leftOut));
        return leftOut();
      },
    );
  return function Part(props: P) {
    // Chosen once per mount: a failed file is asked for again on the next mount, never mid screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const C = useMemo(() => (made ??= lazy(fetchPart)), []);
    return (
      <Suspense fallback={waiting}>
        <C {...props} />
      </Suspense>
    );
  };
}

/**
 * The plain graphite page while the file arrives. PLAN PB2: when a screen change slides this screen
 * in (a push), the slide waits for the screen (holdTransition, at most 350 ms) rather than carrying
 * an empty page in and the screen popping in after. PLAN PERF1 (D): a pushed screen with a bar
 * draws it over a placeholder of the content's place, so even a slide that waited its longest is
 * never a blank page.
 */
function Wait({ bar, handoff }: { bar?: Bar | undefined; handoff: MutableRefObject<Handoff | null> }) {
  useLayoutEffect(() => (transitionRunning() ? holdTransition() : undefined), []);
  const start = useRef<HTMLSpanElement>(null);
  // PLAN POL1: its placeholder's box and when it was drawn, left for the screen to fade in over
  // (kept by the screen, so a wait page drawn again keeps it).
  useLayoutEffect(() => {
    if (!bar) return;
    const at = performance.now();
    let frame = 0;
    // Its box as last drawn (the bar above it may still settle while the file arrives).
    const note = () => {
      const el = start.current;
      const box = el?.isConnected ? boxAfter(el) : null;
      if (box) handoff.current = { box, at };
      frame = requestAnimationFrame(note);
    };
    note();
    return () => cancelAnimationFrame(frame);
  }, [bar, handoff]);
  return (
    <div className={styles.wait} aria-busy="true" data-testid="screen-wait">
      {bar && (
        <>
          <TopBar title={bar.title} leading={<BackButton plain to={bar.back.to} label={bar.back.label} />} />
          <span ref={start} hidden data-reveal="" />
          <Skeleton height={WAIT_PLACEHOLDER} />
          <span hidden data-reveal-end="" />
        </>
      )}
    </div>
  );
}

/**
 * PLAN POL1: drawn first with the screen. When the wait page's placeholder was on screen, the screen's
 * content (not its bar, the same as the wait page's) fades in over a copy of it in the same box.
 */
function Arrived({ handoff }: { handoff: MutableRefObject<Handoff | null> }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    // After the whole commit (still before its paint): React may show the screen before it removes the
    // wait page in the same commit, and the wait page leaves its placeholder's box only as it goes.
    let live = true;
    queueMicrotask(() => {
      // A run of this effect that was undone in the same commit leaves the box for the one that stays.
      if (!live) return;
      const left = handoff.current;
      handoff.current = null;
      const el = ref.current;
      // A wait page gone within its first frames was never really seen: the screen shows at once.
      if (!left || !el || performance.now() - left.at < SEEN_MS) return;
      fadeInAfter(el, (n) => n.tagName === 'HEADER' || n.hasAttribute('data-topbar-head'));
      ghostSkeleton(el, left.box);
    });
    return () => {
      live = false;
    };
  }, [handoff]);
  return <span ref={ref} hidden data-reveal="" />;
}
/** PLAN POL1: the wait page's placeholder box and when it was drawn. */
type Handoff = { box: Box; at: number };

/** The placeholder's height: the first card of a pushed screen (as History and Today's skeletons). */
const WAIT_PLACEHOLDER = 248;

type BoundaryProps = { onRetry: () => void; bar?: Bar | undefined; children: ReactNode };

/** Catches only the failed chunk fetch of its screen; any other error goes on to the app's net. */
class LoadBoundary extends Component<BoundaryProps, { error: unknown }> {
  state: { error: unknown } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error('render failed') };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    // Not a missing file: thrown again so the app's own safety net handles it as before.
    if (!isChunkLoadError(error)) throw error;
    const { bar, onRetry } = this.props;
    const failed = <LoadError text="Could not open this screen. Check your signal." onRetry={onRetry} />;
    if (!bar) return <div className={styles.failed}>{failed}</div>;
    return (
      <div className={styles.failedPushed} data-bare={bar.bare || undefined}>
        <TopBar title={bar.title} leading={<BackButton to={bar.back.to} label={bar.back.label} />} />
        {failed}
      </div>
    );
  }
}

/**
 * Try again. WebKit remembers a module that failed to fetch for the life of the page, so asking
 * again in place may fail again: with signal and nothing active the page is loaded afresh on the
 * same address (all data is saved; this screen had not opened yet). While a workout or a run is
 * active the page is never reloaded (PLAN R1): the file is asked for again in place, as with no
 * signal, which at worst shows this error again rather than losing the run.
 */
export function retryFile(inPlace: () => void, reloadsUnderWorkout = false): void {
  const activity = reloadsUnderWorkout ? async () => ({ ...(await appActivity()), workout: false }) : appActivity;
  // TF1: after a new version took over, the missing file exists only in the new version: reload, once
  // every set and edit being written has landed and none that failed is left only in memory.
  const landed = () => safeToReload(WRITES_WAIT_MS);
  void retryLoad(navigator.onLine, activity, () => window.location.reload(), inPlace, pageFilesGone(), landed);
}


/** The screen's file could not be fetched (marked where the import fails, so no other error is mistaken for it). */
export class ScreenLoadError extends Error {
  constructor(cause: unknown) {
    super('screen file could not load', { cause });
    this.name = 'ScreenLoadError';
  }
}

function isChunkLoadError(error: unknown): boolean {
  return error instanceof ScreenLoadError;
}
