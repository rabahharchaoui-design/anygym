import { AnimatePresence, motion } from 'motion/react';
import { FADE, FADE_OUT, SPRING } from '../../ui/motion';
import styles from './BackupReminder.module.css';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';

type Props = { show: boolean; reason: string; onBackUp: () => void; onLater: () => void };

/** SPEC 9.1: one gentle card on Today when there is no recent backup, with why in one line. */
export function BackupReminder({ show, reason, onBackUp, onLater }: Props) {
  const reduce = useReducedMotionLive();
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.section
          key="backup-reminder"
          className={styles.reminder}
          aria-label="Back up your workouts"
          data-testid="backup-reminder"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, transition: FADE_OUT }}
          transition={reduce ? FADE : SPRING}
        >
          <span className={styles.reminderWords}>
            <span className={styles.reminderText}>Back up your workouts</span>
            <span className={`${styles.reminderReason} num`} data-testid="reminder-reason">
              {reason}
            </span>
          </span>
          <span className={styles.reminderButtons}>
            <button type="button" className={`${styles.reminderLater} pressable`} onClick={onLater} data-testid="reminder-later">
              Not now
            </button>
            <button type="button" className={`${styles.reminderAction} pressable`} onClick={onBackUp} data-testid="reminder-backup">
              Back up
            </button>
          </span>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
