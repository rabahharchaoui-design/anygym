// Stays while something typed in this workout has no stored copy (lib/draftUnsaved.ts), and goes by
// itself once it has one. Never a toast: a toast leaves while the values can still be lost. It has its
// own room: above Log set inside its block (LogSetButton), so nothing under a finger moves and nothing
// is covered; without a Log set block, one line at the top of the list or the exercise.
import { useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { draftsUnsaved, onDraftsUnsaved } from '../../lib/drafts';
import { FADE, FADE_OUT } from '../../ui/motion';
import frame from './Workout.module.css';
import styles from './UnsavedNotice.module.css';

/** Log set writes another way and says itself when it cannot save, so it is a try, not a promise. `plain`: no Log set here, or it cannot help now. */
export const UNSAVED_WORDS = { withLog: 'What you typed is not saved yet. Keep AnyGym open and try Log set.', plain: 'What you typed is not saved yet. Keep AnyGym open.' };

const useUnsaved = () => useSyncExternalStore(onDraftsUnsaved, () => draftsUnsaved());

/**
 * What a screen reader hears: one region that is there before it has words (VoiceOver often skips one
 * that arrives with them) and stays while the lines below come and go between the list and an exercise,
 * so it is read once. As the set table's own status line: always there, empty when nothing is wrong.
 */
export function UnsavedLive() {
  const unsaved = useUnsaved();
  return (
    <p className={frame.srOnly} role="status" data-testid="drafts-unsaved-live">
      {unsaved ? UNSAVED_WORDS.plain : ''}
    </p>
  );
}

/** What is seen (UnsavedLive says it). `at`: over Log set, inset on a page that has none (the exercise pads itself), or edge to edge over the day list. `tryLog`: Log set can be tapped and has not just failed. */
export function UnsavedNotice({ at, tryLog = false }: { at: 'log' | 'exercise' | 'list'; tryLog?: boolean }) {
  const unsaved = useUnsaved();
  return (
    <AnimatePresence initial={false}>
      {unsaved && (
        <motion.p key="unsaved" className={styles.notice} data-at={at} data-testid="drafts-unsaved" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: FADE_OUT }} transition={FADE}>
          {tryLog ? UNSAVED_WORDS.withLog : UNSAVED_WORDS.plain}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
