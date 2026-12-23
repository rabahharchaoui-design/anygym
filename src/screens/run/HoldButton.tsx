import { useState, type ReactNode } from 'react';
import { useHold } from '../../hooks/useHold';
import { tick } from '../../ui/haptics';
import { HoldConfirm } from './HoldConfirm';
import styles from './LiveControls.module.css';

type Props = {
  /** What it does, said whole: "Hold to end the run". */
  label: string;
  /** The words on it. */
  caption: string;
  /** Big: the only control on a locked screen. */
  big?: boolean;
  onDone: () => void;
  testId: string;
  /** A small mark before the words. */
  children?: ReactNode;
  /** TF1-run: asked instead when it is activated without a held finger (VoiceOver): title, line and action. */
  ask: { title: string; line: string; action: string };
  /** TF1: out of use (End is being saved). */
  disabled?: boolean;
};

/**
 * Words that act only after a full one second hold (SPEC 12.2, style sheet "Hold to end"): small
 * words over a 3 px track that fills ice from the left while the finger is down and empties when it
 * lifts early. The filling track is the whole explanation.
 */
export function HoldButton({ label, caption, big = false, onDone, testId, children, ask, disabled = false }: Props) {
  const [asking, setAsking] = useState(false);
  const done = () => {
    tick();
    onDone();
  };
  const { fraction, holding, bind } = useHold(done, undefined, () => setAsking(true));
  const confirm = () => {
    setAsking(false);
    onDone();
  };
  return (
    <>
      <button type="button" className={styles.hold} data-big={big || undefined} data-holding={holding || undefined} data-fraction={fraction.toFixed(2)} aria-label={label} data-testid={testId} data-commit disabled={disabled} {...bind}>
        <span className={styles.holdWords}>
          {children}
          {caption}
        </span>
        <span className={styles.holdTrack} aria-hidden="true">
          <span className={styles.holdFill} style={{ transform: `scaleX(${fraction})` }} />
        </span>
      </button>
      <HoldConfirm open={asking} title={ask.title} line={ask.line} action={ask.action} onConfirm={confirm} onCancel={() => setAsking(false)} />
    </>
  );
}
