import type { ReactNode } from 'react';
import { Button } from './Button';
import styles from './BottomCTA.module.css';

type Props = {
  children: ReactNode;
  onPress: () => void;
  /** Grey and inert until the screen is ready (a pick made, a read done). */
  disabled?: boolean;
  /** Under the grey button, so it never just goes grey (SPEC 23.2). */
  disabledReason?: string;
  /**
   * The reason and the note each keep their own line under the button (PLAN 3.3 rule f), reserved on
   * every screen that uses it: the note never gives way to the reason, and the button sits at one
   * height whether or not this screen has a reason.
   */
  reasonAndNote?: boolean;
  /** Above the button (a quiet "Next up" line, an error). */
  above?: ReactNode;
  /** A quiet second way, on the right of the lines under the button, taking no height of its own (the welcome screen's "Restore a backup"). */
  aside?: ReactNode;
  /** One quiet honest line under the button ("Stays on this phone."). */
  note?: string;
  /**
   * floating: fixed over the bottom of a scrolling page, a dark fade above it (the page keeps
   * padding for it). Otherwise a pinned flex item under the screen's scroller.
   */
  floating?: boolean;
  testId?: string;
  className?: string;
  /** PLAN 3.5f: glass while another control on the screen is the primary one (a deck's Keep); accent by default. */
  variant?: 'primary' | 'secondary';
  /** PLAN M17e: the button commits (starts a workout): a double tap's second tap never reaches it (ui/swallowTap). */
  commit?: boolean;
  /** PLAN Q3b: the words stay on one line at every text size (Button fit). */
  fit?: boolean;
  /** The id of a line already on screen that says why the button is grey (read with it, nothing drawn twice). */
  describedBy?: string;
};

/**
 * PLAN 2.2e: the screen's one primary action, pinned in the thumb zone. Owns the bottom safe area.
 * The button is the app's accent primary (press 0.97 in one frame); disabled it is grey.
 */
export function BottomCTA({ children, onPress, disabled, disabledReason, reasonAndNote, above, aside, note, floating, testId, className, variant = 'primary', commit, fit, describedBy }: Props) {
  // One reserved line under the button (critic B2): the reason while it is grey, the quiet note
  // once it is valid, swapped in place, so the button never moves when it becomes valid.
  const why = disabled && disabledReason ? disabledReason : null;
  const under = reasonAndNote ? null : why;
  const lines = (
    <>
      {reasonAndNote ? (
        <p className={styles.note} data-reason="" data-tight="" data-testid="cta-reason" {...(why ? { role: 'note' } : {})}>
          {why ?? ''}
        </p>
      ) : null}
      {disabledReason || note ? (
        <p className={styles.note} data-after={reasonAndNote ? '' : undefined} data-reason={under ? '' : undefined} {...(under ? { role: 'note' } : {})}>
          {under ?? note ?? ''}
        </p>
      ) : null}
    </>
  );
  return (
    <div className={`${styles.cta} ${className ?? ''}`} data-floating={floating || undefined} data-testid={testId} data-bottom-cta>
      {above}
      <Button onClick={onPress} disabled={disabled} variant={variant} fit={fit} {...(describedBy ? { 'aria-describedby': describedBy } : {})} {...(commit ? { 'data-commit': true } : {})} {...(variant === 'secondary' ? { size: 'lg' as const } : {})}>
        {children}
      </Button>
      {aside ? (
        <div className={styles.lines}>
          <div>{lines}</div>
          {aside}
        </div>
      ) : (
        lines
      )}
    </div>
  );
}
