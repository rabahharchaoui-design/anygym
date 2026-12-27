import { useLayoutEffect, useState } from 'react';
import { CRASH_OPENED, checkEnded, checkStarted, crashWords, everythingSaved, saveAgain } from '../lib/crashReload';
import { Button } from '../ui/Button';
import styles from './AppErrorBoundary.module.css';

type Props = { check?: () => Promise<boolean>; retry?: () => Promise<boolean>; reload?: () => void };

const pageReload = () => window.location.reload();

/**
 * What a crash shows (SPEC 24): plain words and a way out. It says the workout is saved only once
 * lib/crashReload.ts has confirmed it, and Reload asks again first, so a change that only this page
 * holds is never dropped without the person choosing that.
 */
export function CrashScreen({ check = everythingSaved, retry = saveAgain, reload = pageReload }: Props) {
  const [state, setState] = useState(CRASH_OPENED);

  useLayoutEffect(() => {
    let here = true;
    void check().then((ok) => here && setState((s) => checkEnded(s, ok)));
    return () => void (here = false);
    // Once, when the screen appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const press = async () => {
    const retrying = state.saved === false;
    setState(checkStarted);
    const ok = await (retrying ? retry() : check());
    setState((s) => checkEnded(s, ok, retrying));
    if (ok && !retrying) reload();
  };

  const { text, action, canGiveUp } = crashWords(state);
  return (
    <div className={styles.screen} role="alert" data-testid="app-error">
      <div className={styles.card}>
        <h1 className={styles.title}>Something went wrong</h1>
        <p className={`${styles.text} ${styles.twoLines}`}>{text}</p>
        {/* Not Button's `busy`: its bar would cover the word Checking. */}
        <Button onClick={() => void press()} disabled={state.checking} aria-busy={state.checking || undefined}>
          {action}
        </Button>
        {canGiveUp && (
          <Button variant="link" className={styles.link} onClick={reload}>
            Reload and lose the last change
          </Button>
        )}
      </div>
    </div>
  );
}
