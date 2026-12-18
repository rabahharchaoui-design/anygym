import { useId, useRef } from 'react';
import { tick } from './haptics';
import styles from './Switch.module.css';
import { useSquash } from './useSquash';

type Props = {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
};

/**
 * A row with an on/off switch: the whole row is the 48 pt+ hit area. Monolith (board 13, PLAN M14,
 * M15), a real switch since PLAN M19b: the state as a word ("On" white, "Off" secondary) beside a
 * square cut switch (a hairline box, its square knob titanium on the left when off, ice blue on the
 * right when on). Still a real switch (role, aria-checked) for screen readers and specs.
 * PLAN POL2: the knob stretches along its slide and settles square (ui/useSquash).
 */
export function Switch({ label, hint, checked, onChange, disabled }: Props) {
  const id = useId();
  const knob = useRef<HTMLSpanElement>(null);
  useSquash(knob, checked);
  return (
    <label className={styles.row} htmlFor={id} data-disabled={disabled || undefined}>
      <span className={styles.text}>
        <span className={styles.label}>{label}</span>
        {hint && <span className={styles.hint}>{hint}</span>}
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={styles.input}
        checked={checked}
        disabled={disabled}
        aria-checked={checked}
        onChange={(e) => {
          onChange(e.target.checked);
          if (e.target.checked) tick();
        }}
      />
      <span className={styles.word} aria-hidden="true">
        {checked ? 'On' : 'Off'}
      </span>
      <span className={styles.track} aria-hidden="true" data-switch-track>
        <span ref={knob} className={styles.knob} data-knob />
      </span>
    </label>
  );
}
