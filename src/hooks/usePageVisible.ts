import { useSyncExternalStore } from 'react';

// Whether the page is showing (not in the background or behind the app switcher). Moving pictures
// pause while it is hidden (PLAN HT1).
const subscribe = (onChange: () => void) => {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
};
const read = () => document.visibilityState !== 'hidden';

export function usePageVisible(): boolean {
  return useSyncExternalStore(subscribe, read, () => true);
}
