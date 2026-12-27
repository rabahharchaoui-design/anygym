// A sheet kept out of the first download (the gym sheet, "How much time today?"). Its file is fetched
// right after the screen it belongs to has loaded and painted, and is in the offline copy like every
// other file, so a tap opens it in the same frame, exactly as when it was part of the first download.
// A tap that beats the file opens the sheet as soon as it is here. A file that cannot be fetched (no
// signal before the app had saved itself) is said in the sheet, with Try again: never a dead button.
import { useEffect, useSyncExternalStore, type ComponentType } from 'react';
import { Sheet } from '../ui/Sheet';
import { afterLoad } from '../ui/afterPaint';
import { afterPageReturn, pageLeaving } from '../ui/pageLeaving';
import { LoadError } from './LoadError';
import { retryFile } from './LazyScreen';

type SheetProps = { open: boolean; onClose: () => void };
type State<P> = ComponentType<P> | 'wait' | 'failed';

/** A fetch that can only fail (offline, and no service worker to answer it) is not started ahead of the tap: WebKit keeps a failed file failed for the life of the page. */
const canFetch = () => navigator.onLine !== false || !!navigator.serviceWorker?.controller;

/** `label` names the sheet that says its file could not load. */
export function lazySheet<P extends SheetProps>(load: () => Promise<ComponentType<P>>, label: string): ComponentType<P> {
  let state: State<P> = 'wait';
  let asking: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const set = (next: State<P>) => {
    state = next;
    for (const l of listeners) l();
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  const get = () => state;
  // One ask at a time. A fetch cancelled because the page is going away is asked again if it comes back.
  const ask = (): Promise<void> =>
    typeof state === 'function'
      ? Promise.resolve()
      : (asking ??= load()
          .catch((err: unknown) => (pageLeaving() ? afterPageReturn().then(load) : Promise.reject(err)))
          .then(set, () => set('failed'))
          .finally(() => (asking = null)));
  return function LazySheet(props: P) {
    const { open, onClose } = props;
    const now = useSyncExternalStore(subscribe, get, get);
    useEffect(() => afterLoad(() => void (canFetch() && ask())), []);
    useEffect(() => {
      if (open) void ask();
    }, [open]);
    if (typeof now === 'function') {
      const Loaded = now;
      return <Loaded {...props} />;
    }
    return (
      <Sheet open={open && now === 'failed'} onClose={onClose} label={label}>
        <LoadError text="Could not open this. Check your signal." onRetry={() => retryFile(() => void ask())} />
      </Sheet>
    );
  };
}
