import type { Page } from '@playwright/test';

// Runs in the page before the app. Keeps the app's links real, only stops the navigation.
export function cancelExternalNavigation() {
  const local = (href: string) => {
    try {
      const u = new URL(href, location.href);
      if (u.protocol === 'data:' || u.protocol === 'blob:' || u.protocol === 'about:') return true;
      return (u.protocol === 'http:' || u.protocol === 'https:') && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
    } catch {
      return false;
    }
  };
  const w = window as unknown as { __blockedNav: string[] };
  w.__blockedNav = [];
  window.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (a && !local(a.href)) {
        e.preventDefault();
        w.__blockedNav.push(a.href);
      }
    },
    true,
  );
  const open = window.open.bind(window);
  window.open = (url?: string | URL, ...rest: [string?, string?]) => {
    if (url !== undefined && !local(String(url))) {
      w.__blockedNav.push(String(url));
      return null;
    }
    return open(url, ...rest);
  };
}

// Orchestrator's decision (Dec 9, PLAN FL1 part 3): WebKit raises `pageerror: Context is stopped`
// from a Cache API lookup (src/lib/photoCache.ts) still in flight on the OLD document while the test
// reloads or navigates the page, although the app awaits it in try/catch; a user never sees it. The
// app starts no lookup after pagehide; one already running cannot be stopped. So exactly that message,
// and only while that page is navigating (from its main frame's navigation request, or a goto or
// reload call, until the new document has loaded), is not an error. Any other pageerror, and the
// same message at any other time, still fails the test (tests/fl1-stopped-context.spec.ts).
export const STOPPED_CONTEXT = 'Context is stopped';
const navigating = new WeakMap<Page, number>();
/** True for WebKit's stopped document noise during this page's own navigation; pure, for the tests. */
export const isNavigationNoise = (message: string, pageNavigating: boolean) => pageNavigating && message === STOPPED_CONTEXT;
export function trackNavigation(page: Page) {
  if (navigating.has(page)) return;
  navigating.set(page, 0);
  const begin = () => navigating.set(page, (navigating.get(page) ?? 0) + 1);
  const end = () => navigating.set(page, 0);
  page.on('request', (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) begin();
  });
  page.on('load', end);
  for (const name of ['goto', 'reload'] as const) {
    const real = page[name].bind(page) as (...a: unknown[]) => Promise<unknown>;
    (page as unknown as Record<string, unknown>)[name] = async (...a: unknown[]) => {
      begin();
      try {
        return await real(...a);
      } finally {
        end();
      }
    };
  }
}
export const pageNavigating = (page: Page) => (navigating.get(page) ?? 0) > 0;

