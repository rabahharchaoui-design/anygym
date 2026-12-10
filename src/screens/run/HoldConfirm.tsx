import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
// The same sheet shape as the gym switch (one stylesheet, no copy).
import styles from '../../components/gym/Gym.module.css';

type Props = { open: boolean; title: string; line: string; action: string; onConfirm: () => void; onCancel: () => void };

/**
 * TF1-run (SPEC 12.2, 13.3): a hold control activated without a finger held on it (VoiceOver's double
 * tap, a switch control) cannot fill its track, so it asks once here instead: the action, or Cancel.
 * A finger still has to hold; this sheet never opens for a touch.
 */
export function HoldConfirm({ open, title, line, action, onConfirm, onCancel }: Props) {
  return (
    <Sheet open={open} onClose={onCancel} label={title}>
      <div className={styles.body} data-testid="hold-confirm">
        <h2 className={styles.title}>{title}?</h2>
        <p className={styles.sub}>{line}</p>
        <div className={styles.footer}>
          <Button onClick={onConfirm} data-testid="hold-confirm-yes">
            {action}
          </Button>
          <Button variant="quiet" block onClick={onCancel} data-testid="hold-confirm-cancel">
            Cancel
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
