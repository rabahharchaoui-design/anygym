import type { LiveNoteWords } from '../../lib/run';
import styles from './LiveNote.module.css';

type Props = {
  note: LiveNoteWords;
  testId: string;
  /** No room is kept while there is nothing to say (what is under it is anchored at its foot). */
  fold?: boolean;
};

/** The live run's one line of state (lib/run/liveNote), over its numbers. Always there, so a screen reader hears it change. */
export function LiveNote({ note, testId, fold }: Props) {
  return (
    <p className={styles.note} data-tone={note?.tone} data-fold={fold || undefined} data-testid={testId} role="status">
      {note?.text ?? ''}
    </p>
  );
}
