import { useLayoutEffect, useState } from 'react';
import { everythingSaved, saveAgain } from '../lib/crashReload';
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
  const [saved, setSaved] = useState<boolean | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);

  useLayoutEffect(() => {
    let here = true;
    void check().then((ok) => here && setSaved(ok));
    return () => void (here = false);
    // Once, when the screen appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const press = async () => {
    if (busy) return;
    setBusy(true);
    const retrying = saved === false;
    const ok = await (retrying ? retry() : check());
    setBusy(false);
    setSaved(ok);
    if (retrying) setTried(true);
    else if (ok) reload();
  };

  const words =
    saved === null
      ? 'Checking that your workout is saved.'
      : saved
        ? 'Your workout is saved. Reload to pick up where you left off.'
        : tried
          ? 'Your last change is still not saved. Try again in a moment.'
          : 'Your last change is not saved yet. Try again before you reload.';
  return (
    <div className={styles.screen} role="alert" data-testid="app-error">
      <div className={styles.card}>
        <h1 className={styles.title}>Something went wrong</h1>
        <p className={`${styles.text} ${styles.twoLines}`}>{words}</p>
        <Button onClick={() => void press()} busy={busy}>
          {saved === false ? 'Try again' : 'Reload'}
        </Button>
        {saved === false && (
          <Button variant="link" className={styles.link} onClick={reload}>
            Reload and lose the last change
          </Button>
        )}
      </div>
    </div>
  );
}
