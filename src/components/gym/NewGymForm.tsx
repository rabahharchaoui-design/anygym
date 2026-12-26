import { useRef, useState } from 'react';
import { EquipmentStep } from '../../screens/intake/Steps';
import { equipmentPreset } from '../../db/gyms';
import { EQUIPMENT_IDS, type DumbbellRange, type EquipmentId } from '../../db/types';
import { ChoiceCard } from '../../ui/ChoiceCard';
import { SlidingToggle } from '../../ui/SlidingToggle';
import { Button } from '../../ui/Button';
import { SheetFooter } from '../../ui/Sheet';
import { takeTo, takeToRack } from '../../ui/takeTo';
import { PRESET_ICON } from './gymIcons';
import { GYM_PRESETS, presetById, startedFromLine, type GymPresetId } from '../../lib/gymPresets';
import type { Unit } from '../../db/types';
import type { NewGym } from '../../db/gymList';
import styles from './Gym.module.css';
import presetStyles from './GymPresets.module.css';

/**
 * + New gym (PLAN 3.9, SPEC 19): what kind of place, then a name (the kind's own name until one is
 * typed) and an optional city, and its unit. The kind only sets the equipment it starts with;
 * PLAN 3.5j: right here the user taps what the place really has, and the heaviest dumbbell (in kg or
 * lb). The plates and machines are asked on first use, never guessed. PLAN G1b: the rack always
 * starts empty: with dumbbells on, Add waits for the heaviest (or "No dumbbells"); saving confirms the gym.
 */
export function NewGymForm({ unit: startUnit, busy, submitLabel, onSubmit }: { unit: Unit; busy: boolean; submitLabel: string; onSubmit: (gym: NewGym) => void }) {
  const [preset, setPreset] = useState<GymPresetId | null>(null);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [unit, setUnit] = useState<Unit>(startUnit);
  const [equipment, setEquipment] = useState<EquipmentId[]>([]);
  const [range, setRange] = useState<DumbbellRange | undefined>(undefined);
  const placeholder = preset ? presetById(preset).label : 'Hotel in Tokyo';
  // The kind starts the equipment from the SPEC 3 preset (a starting point, said above the picker).
  // PLAN G1b: never the rack: it starts empty and is typed, or "No dumbbells" picked. A rack typed
  // here stays while dumbbells are off (so they come back with it) and is saved only with them on.
  const start = (id: GymPresetId) => setEquipment(equipmentPreset(presetById(id).type, unit).equipment);
  const dumbbells = equipment.includes('dumbbells');
  const startedFrom = preset ? startedFromLine(preset) : null;
  const rackMissing = dumbbells && range === undefined;
  const form = useRef<HTMLDivElement>(null);
  return (
    <div className={styles.form} ref={form} data-testid="new-gym">
      <h2 className={styles.title}>New gym</h2>
      <div className={presetStyles.presets} role="group" aria-label="What kind of place" data-testid="gym-presets">
        {GYM_PRESETS.map((p) => (
          <ChoiceCard
            key={p.id}
            icon={PRESET_ICON[p.id]}
            label={p.label}
            hint={<span className={presetStyles.srHint}>{p.hint}</span>}
            picked={preset === p.id}
            onPress={() => {
              if (preset !== p.id) start(p.id);
              setPreset(p.id);
            }}
            testId={`preset-${p.id}`}
          />
        ))}
      </div>
      {/* Drawn only (each kind's button carries its own hint for a screen reader). */}
      <p className={presetStyles.hint} aria-hidden="true" data-testid="preset-hint">
        {preset ? presetById(preset).hint : ''}
      </p>
      <div className={presetStyles.namePlace}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Name</span>
          <input
            type="text"
            className={styles.input}
            value={name}
            maxLength={40}
            placeholder={placeholder}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="next"
            onChange={(e) => setName(e.target.value)}
            data-testid="gym-name"
          />
        </label>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>City (optional)</span>
          <input
            type="text"
            className={styles.input}
            value={city}
            maxLength={40}
            placeholder="Tokyo"
            autoComplete="address-level2"
            autoCapitalize="words"
            enterKeyHint="done"
            onChange={(e) => setCity(e.target.value)}
            data-testid="gym-city"
          />
        </label>
      </div>
      <div className={styles.unitRow}>
        <span className={styles.fieldLabel} id="new-gym-unit">
          Weights there are in
        </span>
        <SlidingToggle
          labelledBy="new-gym-unit"
          testId="gym-unit"
          options={[
            { value: 'lb', label: 'lb' },
            { value: 'kg', label: 'kg' },
          ]}
          value={unit}
          onChange={(u) => {
            setUnit(u);
            // The rack is in the unit: 50 lb is never read as 50 kg, so it is typed again.
            setRange(undefined);
          }}
        />
      </div>
      {preset && (
        <section className={styles.kit} aria-labelledby="new-gym-kit" data-testid="new-gym-equipment">
          <h3 className={styles.kitTitle} id="new-gym-kit">
            Tap what it has
          </h3>
          {startedFrom && (
            <p className={styles.checkHint} data-testid="new-gym-started">
              {startedFrom}
            </p>
          )}
          <EquipmentStep
            key={`${preset}-${unit}`}
            value={equipment}
            onChange={setEquipment}
            askRange={dumbbells}
            range={range}
            unit={unit}
            onRange={setRange}
            choices={EQUIPMENT_IDS}
          />
        </section>
      )}
      <SheetFooter>
        <Button
          onClick={() => preset && !rackMissing && onSubmit({ preset, name: name.trim() || presetById(preset).label, ...(city.trim() ? { city } : {}), unit, equipment, dumbbellRange: dumbbells ? range! : null })}
          disabled={!preset || busy || rackMissing}
          disabledReason={!preset ? 'Pick what kind of place it is' : rackMissing ? 'Type the dumbbells it has' : undefined}
          onReason={() => (preset ? takeToRack(form.current) : takeTo(form.current?.querySelector<HTMLElement>('[data-testid="gym-presets"] button')))}
          busy={busy}
          data-testid="add-gym"
        >
          {submitLabel}
        </Button>
      </SheetFooter>
    </div>
  );
}
