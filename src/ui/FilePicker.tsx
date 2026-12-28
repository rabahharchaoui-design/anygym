import { forwardRef } from 'react';
import styles from './FilePicker.module.css';

type Props = {
  accept: string;
  /** The picked file; never called when the picker is cancelled. */
  onFile: (file: File) => void;
  testId?: string;
};

/**
 * A hidden file input, opened by a visible button through its ref (`ref.current?.click()`). Emptied
 * after every pick, so picking the same file again counts.
 */
export const FilePicker = forwardRef<HTMLInputElement, Props>(function FilePicker({ accept, onFile, testId }, ref) {
  return (
    <input
      ref={ref}
      type="file"
      accept={accept}
      className={styles.file}
      tabIndex={-1}
      aria-hidden="true"
      data-testid={testId}
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) onFile(file);
      }}
    />
  );
});

/** An AnyGym file: a backup or a workout history. */
export const JSON_FILES = '.json,application/json';
