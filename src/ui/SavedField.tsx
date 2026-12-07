// A text field that saves when the user is done with it (blur or the keyboard's Done). Moved out of
// the gym screen (PLAN 3.9) for the You tab's Name row (PLAN YOU1): the one inline edit of the app.
import { useEffect, useState } from 'react';

type Classes = { field?: string; label?: string; input?: string };

type Props = {
  label: string;
  value: string;
  placeholder?: string;
  testId: string;
  onSave: (v: string) => void;
  classes: Classes;
  maxLength?: number;
  autoComplete?: string;
  /** Focus as it appears (an edit opened by a tap on the row). */
  autoFocus?: boolean;
  /** After a save, or Escape: the row goes back to showing its value. */
  onDone?: () => void;
};

export function SavedField({ label, value, placeholder, testId, onSave, classes, maxLength = 40, autoComplete = 'off', autoFocus = false, onDone }: Props) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const save = () => {
    if (text.trim() !== value) onSave(text);
    onDone?.();
  };
  return (
    <label className={classes.field}>
      <span className={classes.label}>{label}</span>
      <input
        type="text"
        className={classes.input}
        value={text}
        maxLength={maxLength}
        placeholder={placeholder}
        autoComplete={autoComplete}
        autoCapitalize="words"
        enterKeyHint="done"
        autoFocus={autoFocus}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') {
            setText(value);
            onDone?.();
          }
        }}
        data-testid={testId}
      />
    </label>
  );
}
