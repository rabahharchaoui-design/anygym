import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { captureCrash } from '../lib/reporting/capture';
import { devToolsEnabled } from '../screens/dev/devFlag';
import { CrashScreen } from './CrashScreen';

type State = { failed: boolean };

/**
 * The last safety net (SPEC 24, 13.1): a render error anywhere sends a crash report (if allowed) and
 * shows CrashScreen. Nothing is deleted: what is stored comes back after Reload, and the screen says
 * so only when it is true.
 */
export class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    void captureCrash(error, info.componentStack ?? '');
  }

  render() {
    if (!this.state.failed)
      return (
        <>
          {this.props.children}
          {DEV && <CrashProbe />}
        </>
      );
    return <CrashScreen />;
  }
}

const DEV = devToolsEnabled();

/** Dev builds and ?dev only: throws during render on the 'anygym:crash-probe' event (tests). */
function CrashProbe() {
  const [boom, setBoom] = useState(false);
  useEffect(() => {
    const on = () => setBoom(true);
    window.addEventListener('anygym:crash-probe', on);
    return () => window.removeEventListener('anygym:crash-probe', on);
  }, []);
  if (boom) throw new Error('Crash probe');
  return null;
}
