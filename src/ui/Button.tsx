import { useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { BusyLabel } from './BusyLabel';
import { useShrinkToFit } from './useShrinkToFit';
import styles from './Button.module.css';

/** primary: heavy text over an ice blue bar. secondary: heavy text over a hairline. quiet: text only.
 * link (PLAN M19b): quiet words, underlined, so a small action looks tappable. destructive: red text. */
export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'link' | 'destructive';
/** xl: the live run's Pause (60 to 84 px, SPEC 10); lg: the screen's one big action (heading size, 56 pt tall at least); md: two share a row (48 pt). */
export type ButtonSize = 'xl' | 'lg' | 'md';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Full width (the default for primary and secondary). */
  block?: boolean;
  /** Shown under a disabled button, so it never just goes grey (SPEC 23.2). */
  disabledReason?: string;
  /** The reason points at a field that may be out of view: a tap on it, or on the grey button, takes the person there (ui/takeTo). */
  onReason?: () => void;
  /** PLAN Q3b: the words stay on one line, shrinking to fit the width at a big text size (ui/useShrinkToFit). */
  fit?: boolean;
  /**
   * PLAN POL2: real work is running (a save, a restore): after a short beat the label gives way to an
   * inline bar in the same box (ui/BusyLabel), and the button says aria-busy. Disabling stays the caller's.
   */
  busy?: boolean;
  /** Taken but not acted on yet (Start waiting out the double tap guard): it keeps its pressed look. */
  pressed?: boolean;
  className?: string;
  children: ReactNode;
};

/** What a button looks like from its props: the size and width a variant gets when none is given. */
export function buttonLook(variant: ButtonVariant, size?: ButtonSize, block?: boolean): { size: ButtonSize; block: boolean } {
  const lined = variant === 'primary' || variant === 'secondary';
  return { size: size ?? (variant === 'primary' ? 'lg' : 'md'), block: block ?? lined };
}

/**
 * The app's buttons (SPEC 23.2, Monolith). Primary: full width heavy text over a 4 px ice blue bar
 * (pressed: ice blue text, 8 px bar). Secondary: heavy text over a 1 px line. Quiet: text only.
 * Destructive: red text. Disabled: dim text over a dim bar, with the reason under it. All press to
 * 0.97 in one frame; every one is at least 44 pt to tap.
 */
export function Button({ variant = 'primary', size, block, disabledReason, onReason, fit, busy, pressed, className, children, type = 'button', ...rest }: Props) {
  const look = buttonLook(variant, size, block);
  const labelRef = useRef<HTMLSpanElement>(null);
  // Without `fit` the ref is never attached, so the hook does nothing.
  useShrinkToFit(labelRef, typeof children === 'string' ? children : '', 20);
  const button = (
    <button
      type={type}
      className={`${styles.button} ${variant === 'link' ? styles.link : ''} ${className ?? ''}`}
      data-variant={variant}
      data-size={look.size}
      data-block={look.block || undefined}
      data-pressed={pressed || undefined}
      // PLAN M17e: a destructive action commits: the second tap of a double tap that just closed a
      // sheet never reaches it (ui/swallowTap).
      data-commit={variant === 'destructive' || undefined}
      {...(busy !== undefined ? { 'aria-busy': busy || undefined } : {})}
      {...rest}
    >
      <span ref={fit ? labelRef : undefined} className={styles.label} data-fit={fit || undefined}>
        {busy !== undefined ? <BusyLabel busy={busy}>{children}</BusyLabel> : children}
      </span>
    </button>
  );
  if (!rest.disabled || !disabledReason) return button;
  const reason = (
    <span className={styles.reason} role="note">
      {onReason ? (
        <button type="button" className={styles.link} data-reason="">
          {disabledReason}
        </button>
      ) : (
        disabledReason
      )}
    </span>
  );
  // A grey button takes no taps itself: with onReason they fall through it to this wrapper.
  return onReason ? (
    <div className={styles.taken} onClick={onReason}>
      {button}
      {reason}
    </div>
  ) : (
    <>
      {button}
      {reason}
    </>
  );
}
