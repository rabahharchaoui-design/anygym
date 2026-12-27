// The intake's question bodies (PLAN 3.3). Built from the 2.2e components: ChoiceCard for five or
// fewer options, Chip when there are more, SlidingToggle for two option units.
import { ChoiceCard } from '../../ui/ChoiceCard';
import { Chip } from '../../ui/Chip';
import { SlidingToggle } from '../../ui/SlidingToggle';
import { InfoButton } from '../../components/info/InfoButton';
import { Check } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { afterLanding } from '../../ui/nav';
import { prefersReducedMotion } from '../../ui/motion';
import { useFlip } from '../../ui/useFlip';
import type { DumbbellRange, EquipmentId, Unit } from '../../db/types';
import { equipmentCountLine, groupAllOn, groupsFor, toggleGroup, toggleItem } from '../../lib/intake/equipmentGroups';
import { EquipmentArt } from './EquipmentArt';
import { CARDIO, CARDIO_FAVORITES, EQUIPMENT_INFO, EQUIPMENT_LABEL, GOALS, type GoalId, type Option } from '../../lib/intake/options';
import { tapGoal, type UnitsAnswer } from '../../lib/intake/funnel';
import { iconFor } from './icons';
import { DumbbellRangeFields, NoDumbbellsLine } from './DumbbellRangeFields';
import styles from './Intake.module.css';
import unitStyles from './IntakeUnits.module.css';
import equipStyles from './IntakeEquipment.module.css';
import rangeStyles from './IntakeRange.module.css';
import fieldStyles from './IntakeFields.module.css';
import rowStyles from './IntakeRows.module.css';

/** One pick. Cards for five or fewer options, chips for more. `pulse`: the card that was just tapped. */
export function SingleChoice<T extends string | number>({
  options,
  value,
  onPick,
  pulse,
  testId,
  columns,
  fill = true,
  art,
}: {
  options: readonly Option<string>[];
  /** PLAN 3.6i: the 3D icon group of these options ("place": place-full, place-home...). */
  art?: string;
  value: T | undefined;
  onPick: (id: string) => void;
  pulse: string | null;
  testId: string;
  columns?: '1' | '2' | '4';
  /** PLAN 3.3a: the cards grow to fill the screen (off while something shows under them). */
  fill?: boolean;
}) {
  // PLAN 3.5w: when the cards stop filling (something shows under them) they glide to their new places.
  const cards = useRef<HTMLDivElement>(null);
  useFlip(cards, fill);
  if (options.length <= 5)
    return (
      <div ref={cards} className={`${styles.cards} ${rowStyles.list}`} role="group" data-testid={testId} data-fill={fill ? '' : 'off'}>
        {options.map((o) => (
          <div key={o.id} className={styles.pulseWrap} data-pulse={pulse === o.id || undefined}>
            <ChoiceCard icon={iconFor(o.icon)} art={art ? `${art}-${o.id}` : undefined} label={o.label} hint={o.hint} picked={String(value) === o.id} onPress={() => onPick(o.id)} flat testId={`${testId}-${o.id}`} />
          </div>
        ))}
      </div>
    );
  return (
    <div className={`${styles.chips} ${rowStyles.grid}`} data-grid={columns ?? '2'} data-fill role="group" data-testid={testId}>
      {options.map((o) => (
        <div key={o.id} className={styles.pulseWrap} data-pulse={pulse === o.id || undefined}>
          <Chip block icon={iconFor(o.icon)} label={o.label} picked={String(value) === o.id} onPress={() => onPick(o.id)} testId={`${testId}-${o.id}`} />
        </div>
      ))}
    </div>
  );
}

/**
 * PLAN 3.3a: the main goal, up to two. The first tap is tagged Main and leads the plan, the
 * second Also; a third swaps out the Also. Tall tiles that fill the screen, two across.
 */
export function GoalChoice({ value, onChange }: { value: readonly GoalId[]; onChange: (v: GoalId[]) => void }) {
  return (
    <div className={`${styles.chips} ${rowStyles.grid}`} data-grid="2" data-fill role="group" data-testid="q-goal">
      {GOALS.map((o) => {
        const at = value.indexOf(o.id);
        return (
          <Chip
            key={o.id}
            block
            tile
            icon={iconFor(o.icon)}
            art={`goal-${o.id}`}
            label={o.label}
            picked={at >= 0}
            tag={at === 0 ? 'Main' : at === 1 ? 'Also' : ''}
            onPress={() => onChange(tapGoal(value, o.id))}
            testId={`q-goal-${o.id}`}
          />
        );
      })}
    </div>
  );
}

/** Pick any. `only`: an option that clears the rest when picked ("None"). */
export function MultiChoice({
  options,
  value,
  onChange,
  only,
  testId,
  columns,
  fill = true,
}: {
  options: readonly Option<string>[];
  value: readonly string[] | undefined;
  onChange: (v: string[]) => void;
  only?: string;
  testId: string;
  columns?: '1' | '2' | '4';
  /** PLAN 3.3a: the options grow to fill the screen. */
  fill?: boolean;
}) {
  const picked = new Set(value ?? []);
  // Options with pictures become tall tiles when they fill; plain words stay centered.
  const tiles = fill && options.every((o) => !!o.icon);
  const toggle = (id: string) => {
    if (picked.has(id)) return onChange([...picked].filter((x) => x !== id));
    if (id === only) return onChange([id]);
    onChange([...[...picked].filter((x) => x !== only), id]);
  };
  if (options.length <= 5)
    return (
      <div className={`${styles.cards} ${rowStyles.list}`} role="group" data-testid={testId} data-fill={fill ? '' : 'off'}>
        {options.map((o) => (
          <ChoiceCard key={o.id} icon={iconFor(o.icon)} label={o.label} picked={picked.has(o.id)} onPress={() => toggle(o.id)} flat testId={`${testId}-${o.id}`} />
        ))}
      </div>
    );
  return (
    <div className={`${styles.chips} ${rowStyles.grid}`} data-grid={columns ?? '2'} data-fill={fill ? '' : 'off'} role="group" data-testid={testId}>
      {options.map((o) => (
        <Chip key={o.id} block tile={tiles} icon={iconFor(o.icon)} label={o.label} picked={picked.has(o.id)} onPress={() => toggle(o.id)} testId={`${testId}-${o.id}`} />
      ))}
    </div>
  );
}

/** The calm units screen: big two option toggles, the units preselected from the phone's region. */
/** `weight` false: the gym came from a backup with its own kg or lb, so only the rest is asked. */
export function UnitsStep({ value, onChange, weight = true }: { value: UnitsAnswer; onChange: (v: UnitsAnswer) => void; weight?: boolean }) {
  const row = (id: string, label: string, toggle: React.ReactNode) => (
    <div className={unitStyles.unitRow}>
      <span className={unitStyles.unitLabel} id={id}>
        {label}
      </span>
      {toggle}
    </div>
  );
  return (
    <div className={unitStyles.units}>
      {weight && row(
        'u-weight',
        'Weight',
        <SlidingToggle block labelledBy="u-weight" testId="units-weight" options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} value={value.weight} onChange={(weight) => onChange({ ...value, weight })} />,
      )}
      {row(
        'u-distance',
        'Distance',
        <SlidingToggle block labelledBy="u-distance" testId="units-distance" options={[{ value: 'km', label: 'km' }, { value: 'mi', label: 'miles' }]} value={value.distance} onChange={(distance) => onChange({ ...value, distance })} />,
      )}
      {row(
        'u-measure',
        'Body measurements',
        <SlidingToggle block labelledBy="u-measure" testId="units-measure" options={[{ value: 'cm', label: 'cm' }, { value: 'in', label: 'inches' }]} value={value.measure} onChange={(measure) => onChange({ ...value, measure })} />,
      )}
      <div className={unitStyles.unitApart}>
        {row(
          'u-body',
          'Which body should the muscle map show?',
          <SlidingToggle block labelledBy="u-body" testId="units-body" options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} value={value.body} onChange={(body) => onChange({ ...value, body })} />,
        )}
        <p className={fieldStyles.fieldHint} data-testid="units-body-hint">
          Optional. You can change this in Settings.
        </p>
      </div>
    </div>
  );
}

/** B4: the sheet's weight line only where it applies: a bar whose weight the user needs. */
const BAR_WEIGHT_INFO: ReadonlySet<EquipmentId> = new Set<EquipmentId>(['barbell_rack', 'ez_curl_bar']);

/** PLAN 3.5w: the tiles drawn for the screen's first frame: three rows of three, what the slide shows. */
const FIRST_TILES = 9;

/**
 * SPEC 3 equipment picker (PLAN 3.3a): a picture tile for every item, three across, grouped, each
 * group with its own All. ⓘ on anything unusual (SPEC 13.7). Nothing picked is a real answer.
 */
export function EquipmentStep({
  value,
  onChange,
  askRange,
  range,
  unit,
  onRange,
  choices,
}: {
  value: readonly EquipmentId[];
  onChange: (v: EquipmentId[]) => void;
  /** Dumbbells are on at a place with no preset range: ask for it, right under them. */
  askRange: boolean;
  range: DumbbellRange | undefined;
  unit: Unit;
  onRange: (r: DumbbellRange | undefined) => void;
  /** What this place asks about. */
  choices: readonly EquipmentId[];
}) {
  const on = new Set(value);
  const all = choices.every((id) => on.has(id));
  // PLAN G1b: "No dumbbells" picked here turns their tile off (one state, two ways), with Undo while they stay off.
  const [noneHere, setNoneHere] = useState(false);
  const pickNone = () => {
    setNoneHere(true);
    onChange(value.filter((id) => id !== 'dumbbells'));
  };
  // PLAN 3.5w: the slide in carries only the first rows; the rest (below the fold) is added once the
  // screen has landed, so drawing some thirty tiles never costs the transition its frames.
  const [whole, setWhole] = useState(false);
  useEffect(() => afterLanding(() => setWhole(true)), []);
  let room = whole ? Infinity : FIRST_TILES;
  const groups = groupsFor(choices)
    .map((g) => {
      const items = g.items.slice(0, Math.max(0, room));
      room -= items.length;
      return { ...g, shown: items };
    })
    .filter((g) => g.shown.length > 0);
  return (
    <>
      <div className={equipStyles.equipBar}>
        <span className={`${equipStyles.equipCount} num`} aria-live="polite">
          {equipmentCountLine(value, choices)}
        </span>
        <button type="button" className={`${equipStyles.textButton} pressable`} onClick={() => onChange(all ? [] : [...choices])} data-testid="equip-all">
          {all ? 'Turn all off' : 'Turn all on'}
        </button>
      </div>
      <div className={equipStyles.equipGroups} data-testid="equipment" data-whole={whole || undefined}>
        {groups.map((g) => {
          const groupOn = groupAllOn(value, g.items);
          const titleId = `equip-group-${g.id}`;
          return (
            <section key={g.id} className={equipStyles.equipGroup} aria-labelledby={titleId} data-testid={`equip-group-${g.id}`}>
              <div className={equipStyles.groupHead}>
                <h2 className={equipStyles.groupTitle} id={titleId}>
                  {g.label}
                </h2>
                <button
                  type="button"
                  className={`${equipStyles.groupAll} pressable`}
                  aria-pressed={groupOn}
                  aria-label={`All ${g.label.toLowerCase()}`}
                  onClick={() => onChange(toggleGroup(value, g.items))}
                  data-testid={`equip-all-${g.id}`}
                >
                  <Check className={equipStyles.groupAllCheck} width={14} height={14} strokeWidth={3} aria-hidden="true" />
                  All
                </button>
              </div>
              <ul className={equipStyles.equipGrid}>
                {g.shown.flatMap((id) => [
                  <li key={id} className={equipStyles.tileCell}>
                    <button type="button" className={`${equipStyles.tile} ${rowStyles.mark} pressable`} aria-pressed={on.has(id)} onClick={() => onChange(toggleItem(value, id))} data-testid={`equip-${id}`}>
                      <Check className={equipStyles.tileCheck} width={12} height={12} strokeWidth={3.5} aria-hidden="true" data-check />
                      <span className={equipStyles.tileArt}>
                        <EquipmentArt id={id} className={equipStyles.art} />
                      </span>
                      <span className={equipStyles.tileName}>{EQUIPMENT_LABEL[id]}</span>
                    </button>
                    {EQUIPMENT_INFO[id] && (
                      <InfoButton id={EQUIPMENT_INFO[id]!} className={equipStyles.tileInfo} art={<EquipmentArt id={id} accent />} showWeight={BAR_WEIGHT_INFO.has(id)} />
                    )}
                  </li>,
                  ...(id === 'dumbbells' && askRange
                    ? [
                        <li key="dumbbell-range" className={rangeStyles.rangeCell}>
                          {/* Typed numbers belong to their unit: a unit change starts the fields again from the saved rack. */}
                          <DumbbellRangeFields key={unit} range={range} unit={unit} onRange={onRange} onNone={pickNone} />
                        </li>,
                      ]
                    : id === 'dumbbells' && noneHere && !on.has('dumbbells')
                      ? [
                          <li key="dumbbell-none" className={rangeStyles.rangeCell}>
                            <NoDumbbellsLine
                              onUndo={() => {
                                setNoneHere(false);
                                onChange(toggleItem(value, 'dumbbells'));
                              }}
                            />
                          </li>,
                        ]
                      : []),
                ])}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

/** How they feel about cardio, and right there which they like (SPEC 14 step 9). */
export function CardioStep({ cardio, favorites, onCardio, onFavorites }: { cardio: string | undefined; favorites: readonly string[] | undefined; onCardio: (id: string) => void; onFavorites: (v: string[]) => void }) {
  // PLAN 3.5w: on a short screen the kinds arrive below the fold. The page scrolls to show them, only
  // as far as needed and never past their own heading; not when the screen opens with an answer.
  const kinds = useRef<HTMLElement>(null);
  const liked = !!cardio && cardio !== 'none';
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (!opened.current) {
      opened.current = true;
      return;
    }
    const el = kinds.current;
    const page = el?.closest('main');
    if (!el || !page) return;
    const box = el.getBoundingClientRect();
    const view = page.getBoundingClientRect();
    const by = Math.min(box.bottom + 8 - view.bottom, box.top - view.top - 8);
    if (by > 1) page.scrollTo({ top: page.scrollTop + by, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [liked]);
  return (
    <>
      <SingleChoice options={CARDIO} value={cardio} onPick={onCardio} pulse={null} testId="q-cardio" fill={!cardio || cardio === 'none'} />
      {cardio && cardio !== 'none' && (
        <section ref={kinds} className={`${fieldStyles.aboutGroup} ${styles.fadeIn}`} data-testid="cardio-kinds">
          <span className={fieldStyles.fieldLabel}>Any you like? Optional.</span>
          <MultiChoice options={CARDIO_FAVORITES} value={favorites} onChange={onFavorites} testId="q-cardioFavorites" fill={false} />
        </section>
      )}
    </>
  );
}
