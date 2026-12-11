import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import type { NavKind, useNav } from './nav';

// Open bug (Dec 11, SPEC 23.1): every Back to a parent screen (a "Back to X" button, the edge swipe)
// goes back one step in history when the entry below is that parent, so the browser's own Back never
// reopens the screen just left. With no such entry (a deep link, a reload) it opens the parent instead.
// The router numbers its entries (history.state.idx); the path seen at each number is kept here.

const trail = new Map<number, string>();

/** The router's number for the current history entry (null before the router has set one). */
function entryIndex(state: unknown = typeof history === 'undefined' ? null : history.state): number | null {
  const idx = (state as { idx?: unknown } | null)?.idx;
  return typeof idx === 'number' ? idx : null;
}

/** Remembers which path this history entry shows. */
export function noteEntry(path: string, state?: unknown): void {
  const idx = entryIndex(state);
  if (idx !== null) trail.set(idx, path);
}

/** True when the history entry just below this one shows `parent` (so Back is one step). */
export function parentIsBelow(parent: string, state?: unknown): boolean {
  const idx = entryIndex(state);
  return idx !== null && idx > 0 && trail.get(idx - 1) === parent;
}

/** Back to `parent`: one step back in history when it is the entry below, else open it (SPEC 23.1). */
export function backTo(go: ReturnType<typeof useNav>, parent: string, kind: NavKind = 'pop'): void {
  if (parentIsBelow(parent)) go(-1, { kind });
  else go(parent, { kind });
}

/** Tests only. */
export function resetTrail(): void {
  trail.clear();
}

/** Mounted once under the router: notes the path of every entry the app lands on. */
export function useBackTrail(): void {
  const { pathname, key } = useLocation();
  useLayoutEffect(() => noteEntry(pathname), [pathname, key]);
}
