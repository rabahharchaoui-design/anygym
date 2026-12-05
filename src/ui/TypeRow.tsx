import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DUR } from './motion';
import styles from './TypeRow.module.css';

/** How far a finger may slide (px) and still tap. */
const TAP_SLOP = 10;

type Props = {
  /** The row's name in giant type ("Push"). */
  title: string;
  /** Small lines under the name: a fact, a count line. Empty ones are left out. */
  lines?: readonly (ReactNode | null | undefined)[];
  /** A small mark on the right in the one accent ("Recommended"). */
  tag?: string | null;
  /** Shown dimmed (a fact to weigh, never a block: the row still opens). */
  dimmed?: boolean;
  /** No tap: the row only says something (a target that is not available here). */
  onPress?: (() => void) | null;
  testId?: string;
  /** Data attributes for the row (data-target, data-key...). */
  data?: Record<`data-${string}`, string | undefined>;
  /** Test ids of the title and of each line, in order. */
  titleTestId?: string;
  lineTestIds?: readonly (string | undefined)[];
  tagTestId?: string;
};

/**
 * A Monolith list row (SPEC 10, boards 01 and 12): a giant name on the left, small lines under it, a
 * small accent mark on the right, a hairline under it. No box, no chevron, no round button: the whole
 * row is the button (44 pt and up). The press shows even on the quickest tap: it holds a beat after the
 * finger lifts (motion.ts DUR.press). A finger that slides more than TAP_SLOP is not a tap, so a drag
 * across a row never picks it (a row is tapped, never swiped). Without onPress it is plain words.
 */
export function TypeRow({ title, lines = [], tag, dimmed, onPress, testId, data, titleTestId, lineTestIds = [], tagTestId }: Props) {
  const [pressed, setPressed] = useState(false);
  const release = useRef(0);
  const down = useRef<{ x: number; y: number } | null>(null);
  const slid = useRef(false);
  useEffect(() => () => window.clearTimeout(release.current), []);
  const press = (on: boolean, hold = 0) => {
    window.clearTimeout(release.current);
    if (on || !hold) setPressed(on);
    else release.current = window.setTimeout(() => setPressed(false), hold);
  };
  const body = (
    <>
      <span className={styles.text}>
        <span className={styles.title} data-testid={titleTestId}>
          {title}
        </span>
        {lines.map((line, i) =>
          line == null || line === '' ? null : (
            <span key={i} className={`${styles.line} num`} data-testid={lineTestIds[i]}>
              {line}
            </span>
          ),
        )}
      </span>
      {tag && (
        <span className={styles.tag} data-testid={tagTestId}>
          {tag}
        </span>
      )}
    </>
  );
  if (!onPress)
    return (
      <div className={styles.row} data-inert="" data-dimmed={dimmed || undefined} data-testid={testId} {...data}>
        {body}
      </div>
    );
  return (
    <button
      type="button"
      className={`${styles.row} pressable`}
      data-dimmed={dimmed || undefined}
      data-pressed={pressed || undefined}
      data-testid={testId}
      {...data}
      onClick={() => {
        if (!slid.current) onPress();
        slid.current = false;
      }}
      onPointerDown={(e) => {
        down.current = { x: e.clientX, y: e.clientY };
        slid.current = false;
        press(true);
      }}
      onPointerMove={(e) => {
        if (down.current && Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y) > TAP_SLOP) {
          slid.current = true;
          press(false);
        }
      }}
      onPointerUp={() => {
        down.current = null;
        press(false, DUR.press);
      }}
      onPointerCancel={() => press(false)}
      onPointerLeave={() => press(false)}
    >
      {body}
    </button>
  );
}
