// Stays while something typed in this workout has no stored copy (lib/draftUnsaved.ts), and goes by
// itself once it has one. Never a toast: a toast leaves while the values can still be lost. It has its
// own room: above Log set inside its block (LogSetButton), so nothing under a finger moves and nothing
// is covered; without a Log set block, one line at the top of the list or the exercise.
import { useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { draftsUnsaved, onDraftsUnsaved } from '../../lib/drafts';
import { FADE, FADE_OUT } from '../../ui/motion';
import styles from './UnsavedNotice.module.css';

/** Log set writes another way and says itself when it cannot save, so it is a try, not a promise. */
export const UNSAVED_WORDS = { withLog: 'What you typed is not saved yet. Keep AnyGym open and try Log set.', plain: 'What you typed is not saved yet. Keep AnyGym open.' };

/** `at`: over Log set, inset on a page that has none (the exercise pads itself), or edge to edge over the day list. */
export function UnsavedNotice({ at }: { at: 'log' | 'exercise' | 'list' }) {
  const unsaved = useSyncExternalStore(onDraftsUnsaved, () => draftsUnsaved());
  return (
    <AnimatePresence initial={false}>
      {unsaved && (
        <motion.p key="unsaved" className={styles.notice} data-at={at} data-testid="drafts-unsaved" role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: FADE_OUT }} transition={FADE}>
          {at === 'log' ? UNSAVED_WORDS.withLog : UNSAVED_WORDS.plain}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
