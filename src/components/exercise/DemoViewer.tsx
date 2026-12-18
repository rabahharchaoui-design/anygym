import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent, type PanInfo } from 'motion/react';
import { FADE, FADE_OUT, SHEET_SPRING } from '../../ui/motion';
import { useSheetLayer } from '../../ui/useSheetLayer';
import { XIcon } from '../../ui/icons';
import type { DemoImages } from '../../lib/exerciseInfo';
import { FormDemo } from './FormDemo';
import { frameCount } from '../../lib/demoSequence';
import { ViewerSteps } from './DemoSteps';
import styles from './DemoViewer.module.css';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';

type Props = {
  open: boolean;
  onClose: () => void;
  name: string;
  demo: DemoImages;
  /** "Form details": the exercise sheet (watch out, good for), when the caller has one. */
  onDetails?: () => void;
};

/**
 * The full screen form demo (PLAN 2.2b): a dark backdrop, the photos uncropped at full width, the
 * crossfade running. Closes with the button, a tap anywhere, a swipe down, Escape or Back.
 */
export function DemoViewer({ open, ...rest }: Props) {
  return createPortal(<AnimatePresence>{open && <Frame key="viewer" {...rest} />}</AnimatePresence>, document.body);
}

const SWIPE_CLOSE = 90;
const FLICK = 700;

function Frame({ onClose, name, demo, onDetails }: Omit<Props, 'open'>) {
  const reduce = useReducedMotionLive();
  const present = useIsPresent();
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // PLAN D1: a 3 or 4 frame sequence steps here too, its bar under the photo.
  const sequence = frameCount(demo) > 2;

  useSheetLayer(present, rootRef, closeRef, (root) => root.querySelector<HTMLElement>('[data-close]')?.focus({ preventScroll: true }));

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > SWIPE_CLOSE || info.velocity.y > FLICK) onClose();
  };

  return (
    <motion.div
      ref={rootRef}
      className={styles.root}
      role="dialog"
      aria-modal="true"
      aria-label={`How to do ${name}`}
      data-testid="demo-viewer"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: FADE }}
      transition={reduce ? FADE : FADE_OUT}
      style={{ pointerEvents: present ? undefined : 'none' }}
      onClick={onClose}
    >
      <motion.div
        className={styles.stage}
        data-steps={sequence || undefined}
        drag={reduce ? false : 'y'}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.05, bottom: 0.9 }}
        dragSnapToOrigin
        onDragEnd={onDragEnd}
        // Reduce Motion: the photo stays put, but the same swipe down still closes (with the fade).
        onPanEnd={reduce ? onDragEnd : undefined}
        initial={reduce ? false : { scale: 0.94, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        exit={reduce ? undefined : { scale: 0.96, y: 24 }}
        transition={SHEET_SPRING}
      >
        {sequence ? (
          <ViewerSteps demo={demo} name={name} />
        ) : (
          <FormDemo demo={demo} name={name} hero />
        )}
      </motion.div>
      <p className={styles.title}>{name}</p>
      <button type="button" className={`${styles.close} pressable`} data-close onClick={onClose} aria-label="Close">
        <XIcon width={22} height={22} strokeWidth={2.4} aria-hidden="true" />
      </button>
      {onDetails && (
        <button
          type="button"
          className={`${styles.details} pressable`}
          onClick={(e) => {
            e.stopPropagation();
            onDetails();
          }}
        >
          Form details
        </button>
      )}
    </motion.div>
  );
}
