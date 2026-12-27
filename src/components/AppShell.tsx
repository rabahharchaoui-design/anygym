import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { TabBar } from '../ui/TabBar';
import { ResumeBar } from '../ui/ResumeBar';
import { workoutShortTitle } from '../screens/history/historyWords';
import { getActiveSession } from '../db/workouts';
import { getActiveRun } from '../db/runs';
import { activityMoment } from '../lib/idleWatch';
import { useLive } from '../hooks/useLive';
import { EdgeSwipe } from '../ui/EdgeSwipe';
import { hasBackStep, runBackStep } from '../ui/backStep';
import { backTo } from '../ui/backTrail';
import { depthOf, lastNavMove, playTabArrival, takeEntering, useNav } from '../ui/nav';
import { ArrivalSpot, ScrollSpot } from '../ui/ScrollSpot';
import { arrivalRestores, recallSpot } from '../lib/scrollMemory';
import { playEntranceWhenDrawn } from '../ui/entrance';
import { TodayScreen } from '../screens/TodayScreen';
import { PlansScreen } from '../screens/plans/PlansScreen';
import { PlacePlans } from '../screens/plans/PlacePlans';
import { HistoryScreen, QuickScreen, SettingsScreen, WorkoutUnder } from '../screens/lazyScreens';
import type { CameFrom } from '../ui/takeTo';
import styles from './AppShell.module.css';

/** The screen a pushed screen goes back to (null on a tab root). */
export function parentOf(pathname: string): string | null {
  if (pathname === '/quick' || pathname.startsWith('/dev/')) return '/';
  // PLAN 3.9: Gyms, a gym, its equipment: each goes back one level (Settings is the You tab, M14).
  const gyms = /^(\/settings\/gyms(?:\/[^/]+)?)\/[^/]+$/.exec(pathname);
  if (gyms) return gyms[1]!;
  if (pathname.startsWith('/settings/')) return '/settings';
  const place = /^(\/plans\/place\/[^/]+)\/[^/]+$/.exec(pathname);
  if (place) return place[1]!;
  if (pathname.startsWith('/plans/')) return '/plans';
  if (pathname.startsWith('/history/')) return '/history';
  return null;
}

/** PLAN 4.3: a run found still going at the app's start is opened once (it comes back paused on the Run tab). */
let runChecked = false;

const UNDER: Record<string, () => ReactNode> = {
  '/': () => <TodayScreen />,
  '/plans': () => <PlansScreen />,
  '/history': () => <HistoryScreen />,
  '/settings': () => <SettingsScreen />,
  '/quick': () => <QuickScreen />,
};

/** The screen drawn under an edge swipe back to `parent` (a place's plan list reads its own URL). */
function underFor(parent: string): ReactNode {
  if (parent.startsWith('/plans/place/')) return <PlacePlans placeId={parent.slice('/plans/place/'.length)} />;
  if (parent.startsWith('/workout/')) return <WorkoutUnder path={parent} />;
  return UNDER[parent]?.() ?? null;
}

/**
 * Fixed full-screen frame. Each screen is its own scroll layer (so it starts at the top and the
 * floating tab bar never rubber-bands with it). Pushed screens get the interactive edge swipe back.
 */
export function AppShell() {
  const { pathname, state } = useLocation();
  const outlet = useOutlet();
  const go = useNav();
  const layerRef = useRef<HTMLElement>(null);
  // A gym's equipment opened from a picker with no rack goes back to that picker's screen, as its Back button does.
  const sentFrom = pathname.startsWith('/settings/gyms/') ? (state as CameFrom | null)?.back : undefined;
  const parent = sentFrom ?? parentOf(pathname);
  // PLAN POL1: Back and a tab switch show the screen where it was scrolled; a push starts at the top.
  const lastPath = useRef<string | null>(null);
  const back = useMemo(() => {
    const move = lastNavMove();
    const kind = move && move.from === lastPath.current ? move.kind : 'none';
    return arrivalRestores(kind, lastPath.current === null ? null : depthOf(lastPath.current), depthOf(pathname));
  }, [pathname]);
  useEffect(() => {
    lastPath.current = pathname;
  }, [pathname]);
  const arrival = back ? recallSpot(pathname) : null;
  // PLAN 3.5w: a tab switch moves only the arriving screen (never the tab bar), before its first paint.
  useLayoutEffect(() => {
    playTabArrival(layerRef.current);
    // PLAN MP1: a pushed screen's blocks stagger in (Quick has its own choreography, Q6).
    if (takeEntering() && pathname !== '/quick') return playEntranceWhenDrawn(layerRef.current);
  }, [pathname]);
  const pushed = pathname === '/quick' || pathname.startsWith('/plans/') || pathname.startsWith('/history/') || pathname.startsWith('/settings/');
  // PLAN M19b: History's own pages (a workout, a run, run records) keep the tab bar, so History stays lit.
  const barHidden = pushed && !pathname.startsWith('/history/');
  const active = useLive(() => getActiveSession(), []);
  // Today has its own in progress card; the bar is for the other tabs.
  const resuming = !!active.data && !pushed && pathname !== '/';
  // PLAN 4.3: a run goes on whatever tab shows; the Run tab has its own way back to it.
  const run = useLive(() => getActiveRun().then((r) => !!r), []);
  const running = !!run.data && !pushed && pathname !== '/run' && !resuming;
  // R10 (3): a new version that took over waits for these moments (lib/idleWatch.ts); the router moves
  // with pushState, so no 'hashchange' tells it that Finish or the run's end happened.
  const hasWorkout = !!active.data;
  const hasRun = !!run.data;
  useEffect(() => activityMoment(), [pathname, hasWorkout, hasRun]);
  useEffect(() => {
    if (!run.ready || runChecked) return;
    runChecked = true;
    if (run.data && pathname !== '/run') go('/run', { kind: 'none' });
    // Once, with the first answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.ready]);
  return (
    <div className={styles.shell} data-shell data-resume={resuming || running || undefined}>
      <div className={styles.stage}>
        <main key={pathname} ref={layerRef} className={styles.page} data-scroller>
          <ScrollSpot route={pathname} restore={back} />
          {/* Always a little taller than the screen, so a large title can hand over to the compact
              one on short pages too (iOS pages always scroll). */}
          <ArrivalSpot.Provider value={arrival}>
            <div className={styles.content}>{outlet}</div>
          </ArrivalSpot.Provider>
        </main>
        {parent && (
          <EdgeSwipe
            key={`swipe-${pathname}`}
            layerRef={layerRef}
            // PLAN Q4: a screen with a step of its own (Quick's deck, the builder) goes back that one step, as its Back button does.
            onBack={() => runBackStep() || backTo(go, parent, 'none')}
            under={() => (
              <div className={styles.page} data-scroller>
                {hasBackStep() ? null : (
                  <>
                    {/* PLAN POL1: the screen under the finger is where Back will show it. */}
                    <ScrollSpot route={parent} restore save={false} />
                    <ArrivalSpot.Provider value={recallSpot(parent)}>{underFor(parent)}</ArrivalSpot.Provider>
                  </>
                )}
              </div>
            )}
          />
        )}
      </div>
      {/* A workout in progress floats above the tab bar on every tab (one tap back to its list). */}
      <ResumeBar session={resuming ? (active.data ?? null) : null} label={active.data ? workoutShortTitle(active.data) : undefined} run={running} hidden={!resuming && !running} />
      {/* Like iOS, pushed screens hide the tab bar (Settings is the You tab since M14: it keeps it;
          History's detail pages keep it too, PLAN M19b). */}
      <TabBar hidden={barHidden} />
    </div>
  );
}
