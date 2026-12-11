import { ArrowDown, ArrowUp } from 'lucide-react';
import { Sheet, SheetFooter } from '../../ui/Sheet';
import { Button } from '../../ui/Button';
import { Switch } from '../../ui/Switch';
import { EQUIPMENT_LABEL } from '../../lib/intake/options';
import type { QuickItem } from '../../lib/quick';
import type { BuilderCard } from '../../lib/quickBuilder';
import { itemLine } from './DeckCard';
import type { Review } from './useReview';
import styles from './Review.module.css';
import curate from '../../components/deck/Curate.module.css';

// PLAN Q5: the review list's three sheets. Move (a row's handle tapped: Move up and Move down, the
// keyboard and VoiceOver way), Add an exercise (the builder's pool: sure gear, a sure demo, the person's
// own gates and the generator's sets and reps; never a move already in the list) and the gear for this
// workout (a switch per piece of the gym's gear the list uses; never written to the gym).

type MoveProps = { item: QuickItem | null; at: number; of: number; canUp: boolean; canDown: boolean; onMove: (by: -1 | 1) => void; onClose: () => void };

export function MoveSheet({ item, at, of, canUp, canDown, onMove, onClose }: MoveProps) {
  return (
    <Sheet open={!!item} onClose={onClose} label={item ? `Move ${item.name}` : 'Move'} footer>
      {item && (
        <div className={curate.sheet} data-testid="move-sheet">
          <h2 className={curate.sheetTitle}>{item.name}</h2>
          <p className={`${curate.sheetSub} num`} data-testid="move-at" aria-live="polite">
            {at + 1} of {of}
          </p>
          <div className={styles.moveRow}>
            <Button variant="secondary" size="md" disabled={!canUp} onClick={() => onMove(-1)} data-testid="move-up">
              <ArrowUp aria-hidden width={20} height={20} />
              Move up
            </Button>
            <Button variant="secondary" size="md" disabled={!canDown} onClick={() => onMove(1)} data-testid="move-down">
              <ArrowDown aria-hidden width={20} height={20} />
              Move down
            </Button>
          </div>
        </div>
      )}
      <SheetFooter>
        <Button variant="quiet" onClick={onClose} data-testid="move-done">
          Done
        </Button>
      </SheetFooter>
    </Sheet>
  );
}

type AddProps = { open: boolean; options: readonly BuilderCard[]; onPick: (c: BuilderCard) => void; onClose: () => void };

export function AddSheet({ open, options, onPick, onClose }: AddProps) {
  return (
    <Sheet open={open} onClose={onClose} label="Add an exercise" scroll>
      {open && (
        <div className={curate.sheet} data-testid="add-sheet">
          <h2 className={curate.sheetTitle}>Add an exercise</h2>
          <p className={curate.sheetSub}>Moves your gym has that we can show you. Tap one to add it at the end.</p>
          <ul className={styles.picks}>
            {options.map((c) => (
              <li key={c.item.id}>
                <button type="button" className={`${styles.pick} pressable`} data-testid="add-option" data-exercise={c.item.id} onClick={() => onPick(c)}>
                  <span className={styles.name}>{c.item.name}</span>
                  <span className={`${styles.sets} num`}>{itemLine(c.item)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}

type GearProps = { open: boolean; gear: Review['gear']; onClose: () => void };

export function GearSheet({ open, gear, onClose }: GearProps) {
  return (
    <Sheet open={open} onClose={onClose} label="Gear for this workout" scroll footer>
      {open && (
        <div className={curate.sheet} data-testid="gear-sheet">
          <h2 className={curate.sheetTitle}>Gear for this workout</h2>
          <p className={curate.sheetSub}>Turn off what is taken today. Only this workout changes, never your gym.</p>
          {gear.choices.map((id) => (
            <div key={id} data-testid="gear-choice" data-gear={id}>
              <Switch label={EQUIPMENT_LABEL[id]} checked={!gear.off.includes(id)} onChange={(use) => gear.set(id, use)} />
            </div>
          ))}
          {gear.line && (
            <p className={styles.line} role="status">
              {gear.line}
            </p>
          )}
        </div>
      )}
      <SheetFooter>
        <Button variant="quiet" onClick={onClose} data-testid="gear-done">
          Done
        </Button>
      </SheetFooter>
    </Sheet>
  );
}
