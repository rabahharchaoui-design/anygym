// PLAN Q3a1 (SPEC 20.3): Quick's choose list. "Your plan" on top when a plan day is active, then the
// eight targets from useQuickTargets in its order, as giant type rows (Monolith). Every word about
// recovery (Recommended, "Trained yesterday", the no history line) and every "not available" reason
// comes from the hook; a workout shorter than the chip says why in the lib's own words (shortLine).
// This file only lays them out. A row is tapped, never swiped.
import { countLine, shortLine, type Concept } from '../../lib/quick';
import { TARGET_TITLE } from '../../lib/quickCards';
import type { TargetRow } from '../../lib/quickTargets';
import { Skeleton } from '../../ui/Skeleton';
import { Reveal } from '../../ui/Reveal';
import { TypeRow } from '../../ui/TypeRow';
import styles from './Quick.module.css';

/** The deck memory's key of a row (lib keys repeat: Best for today builds another row's workout). */
export const targetKey = (id: string) => (id === 'plan' ? 'plan' : `target:${id}`);

/** The one Recommended word (SPEC 20.3). */
const RECOMMENDED = 'Recommended';

type Props = {
  plan: Concept | null;
  rows: readonly TargetRow[] | null;
  onPick: (key: string, concept: Concept) => void;
  /** Opens the gym's equipment at the dumbbells (a row that only waits for them). */
  onSetRack: () => void;
};

const LOADING = (
  <div className={styles.targets} data-testid="targets-loading">
    {Array.from({ length: 8 }, (_, i) => (
      <Skeleton key={i} height={64} />
    ))}
  </div>
);

/** PLAN POL1: on a first open the rows fade in over their skeleton (ui/Reveal). */
export function TargetRows(props: Props) {
  return (
    <Reveal waiting={!props.rows} skeleton={LOADING}>
      {props.rows && <Rows {...props} rows={props.rows} />}
    </Reveal>
  );
}

function Rows({ plan, rows, onPick, onSetRack }: Props & { rows: readonly TargetRow[] }) {
  return (
    <div className={styles.targets} data-testid="target-rows">
      {plan && (
        <TypeRow
          title={plan.title}
          lines={[plan.line, countLine(plan.items, plan.minutes), shortLine(plan)]}
          onPress={() => onPick(targetKey('plan'), plan)}
          testId="concept-plan"
          data={{ 'data-concept': 'plan', 'data-target': 'plan', 'data-key': targetKey('plan') }}
          titleTestId="concept-title"
          lineTestIds={['concept-why', 'concept-meta', 'concept-short']}
        />
      )}
      {rows.map(({ entry, build }) => {
        const key = targetKey(entry.id);
        const data = { 'data-target': entry.id, 'data-key': key, 'data-available': String(build.ok), 'data-recommended': entry.recommended ? '' : undefined };
        if (!build.ok)
          return <TypeRow key={key} title={entry.title} lines={[build.words]} onPress={build.setRack ? onSetRack : null} testId={`target-${entry.id}`} data={data} titleTestId="concept-title" lineTestIds={['target-missing']} />;
        // Best for today names what it builds; the fact or the no history line is the hook's own.
        const builds = entry.id === 'best' ? TARGET_TITLE[entry.builds] : null;
        return (
          <TypeRow
            key={key}
            title={entry.title}
            lines={[entry.fact ?? entry.line, builds, countLine(build.concept.items, build.concept.minutes), shortLine(build.concept)]}
            tag={entry.recommended ? RECOMMENDED : null}
            dimmed={entry.dimmed}
            onPress={() => onPick(key, build.concept)}
            testId={`target-${entry.id}`}
            data={data}
            titleTestId="concept-title"
            lineTestIds={['target-fact', 'target-builds', 'concept-meta', 'concept-short']}
            tagTestId="target-tag"
          />
        );
      })}
    </div>
  );
}
