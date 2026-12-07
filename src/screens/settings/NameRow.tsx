// PLAN YOU1: the Name row at the top of the You list. The name in words on the right; a tap turns
// the row into its own text field in place (the app's one inline edit, ui/SavedField), same height,
// nothing moves. Done or leaving the field saves at once: trimmed, at most 24 characters, empty
// clears the name. It never leaves the phone.
import { useState } from 'react';
import { SavedField } from '../../ui/SavedField';
import { NAME_MAX } from '../../lib/profileName';
import styles from '../Settings.module.css';
import own from './NameRow.module.css';

const CLASSES = { field: `${styles.unitRow} ${own.field}`, label: own.label, input: own.input };

export function NameRow({ name, disabled, onSave }: { name: string; disabled: boolean; onSave: (name: string) => void }) {
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <SavedField
        label="Name"
        value={name}
        placeholder="Your first name"
        testId="name-row-input"
        maxLength={NAME_MAX}
        autoComplete="given-name"
        autoFocus
        classes={CLASSES}
        onSave={onSave}
        onDone={() => setEditing(false)}
      />
    );
  return (
    <button type="button" className={`${styles.linkRow} pressable`} disabled={disabled} onClick={() => setEditing(true)} data-testid="profile-name">
      <span className={styles.unitLabel}>Name</span>
      <span className={`${styles.value} ${styles.oneLine} ${name ? '' : own.empty}`} data-testid="profile-name-value">
        {name || 'Add'}
      </span>
    </button>
  );
}
