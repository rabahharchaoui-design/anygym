import { Odometer } from '../../ui/Odometer';
import { useRef } from 'react';
import { usePressHold } from '../../hooks/usePressHold';
import styles from './RepsStepper.module.css';

type Props = {
  value: number;
  onChange: (n: number) => void;
  label?: string;
  unit?: string;
  min?: number;
  max?: number;
  /** Workout size: a little shorter so the set card fits one screen. */
  compact?: boolean;
  /** Amount per tap (rest time: 15 s). */
  step?: number;
};

const HOLD_DELAY_MS = 400;
const REPEAT_MS = 90;

/** Big − number + stepper. A tap steps once; holding repeats, until the finger lifts or slides away. */
export function RepsStepper({ value, onChange, label = 'Reps', unit, min = 1, max = 999, compact = false, step: by = 1 }: Props) {
  const valueRef = useRef(value);
  valueRef.current = value;
  const repeat = useRef<number>(undefined);

  const step = (d: number) => {
    const next = Math.min(max, Math.max(min, valueRef.current + d * by));
    if (next !== valueRef.current) {
      valueRef.current = next;
      onChange(next);
    }
  };

  const press = usePressHold<number>({
    ms: HOLD_DELAY_MS,
    onTap: step,
    onHold: (d) => {
      step(d);
      repeat.current = window.setInterval(() => step(d), REPEAT_MS);
    },
    onEnd: () => window.clearInterval(repeat.current),
  });

  const button = (d: number, text: string, name: string, disabled: boolean) => (
    <button
      type="button"
      className={`${styles.step} pressable`}
      aria-label={name}
      disabled={disabled}
      {...press(d)}
    >
      {text}
    </button>
  );

  return (
    <div className={styles.root} role="group" aria-label={label} data-compact={compact}>
      {button(-1, '−', `Fewer ${label.toLowerCase()}`, value <= min)}
      <div className={styles.readout}>
        <span className={`${styles.value} num`} data-testid={`stepper-${label.toLowerCase()}`} aria-live="polite">
          <Odometer value={value} />
        </span>
        <span className={styles.label}>{unit ?? label.toLowerCase()}</span>
      </div>
      {button(1, '+', `More ${label.toLowerCase()}`, value >= max)}
    </div>
  );
}
