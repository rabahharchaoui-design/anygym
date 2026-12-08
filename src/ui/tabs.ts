// The five main tabs and which one a path belongs to (SPEC 23.1, PLAN M14: G's round 2 boards).
// The tab bar draws them from this one list (PLAN M19b: an icon over each word); a new tab or a new
// order is a change here, never in the bar's layout. Settings is the You tab; its sub screens (gyms,
// import) light no tab.
import { HistoryIcon, PlansIcon, RunIcon, TodayIcon, YouIcon } from './icons';

export const TABS = [
  { to: '/', label: 'Today', id: 'today', icon: TodayIcon, also: [] },
  { to: '/plans', label: 'Plan', id: 'plan', icon: PlansIcon, also: [] },
  { to: '/run', label: 'Run', id: 'run', icon: RunIcon, also: [] },
  { to: '/history', label: 'History', id: 'history', icon: HistoryIcon, also: [] },
  { to: '/settings', label: 'You', id: 'you', icon: YouIcon, also: [] },
] as const;

/** The tab roots, each at depth 0 of the navigation. */
export const TAB_ROOTS: readonly string[] = TABS.map((t) => t.to);

/** Which tab a path belongs to: its own route, a route listed under it, or anything below it. */
export function activeTab(pathname: string): string | null {
  const hit = TABS.find(
    ({ to, also }) => pathname === to || (also as readonly string[]).includes(pathname) || (to !== '/' && to !== '/settings' && pathname.startsWith(`${to}/`)),
  );
  return hit?.to ?? null;
}
