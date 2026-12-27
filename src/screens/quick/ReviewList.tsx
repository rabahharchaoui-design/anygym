import { useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, Reorder, useDragControls, useIsPresent } from 'motion/react';
import { GripVertical } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Switch } from '../../ui/Switch';
import { XIcon } from '../../ui/icons';
import { COLLAPSE, COLLAPSE_TWEEN, GLIDE, INSTANT, LIFT } from '../../ui/motion';
import { stepOut } from '../../ui/collapse';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';
import { blockLabel, type QuickItem } from '../../lib/quick';
import { itemLine } from './DeckCard';
import { AddSheet, GearSheet, MoveSheet } from './ReviewSheets';
import type { Review } from './useReview';
import styles from './Review.module.css';

// PLAN Q5 (SPEC 20.3): the review list under the deck (scroll down to it; the deck stays first). Every
// move of the workout in the order it starts with: drag a row by its handle (the row itself scrolls
// the page), or tap the handle for Move up and Move down (keyboard and VoiceOver); Remove is the deck's
// own (this workout only, Undo). Under it: Add an exercise, the abs finisher and the gear for this
// workout. The drag follows the finger with the app's one reorder (motion Reorder, as FocusRank).

const keyOf = (it: QuickItem) => `${it.slot}|${it.id}`;

type Props = { review: Review; done: boolean };

export function ReviewList({ review, done }: Props) {
  const { items } = review;
  const [moving, setMoving] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [gearOpen, setGearOpen] = useState(false);
  // The row a drag started on: each step of the drag moves it one place (groups stay whole, lib/quickReview).
  const dragged = useRef<string | null>(null);
  const keys = items.map(keyOf);
  const onReorder = (next: string[]) => {
    const k = dragged.current;
    const from = k ? keys.indexOf(k) : -1;
    const to = k ? next.indexOf(k) : -1;
    if (from === -1 || to === -1 || to === from) return;
    review.move(from, to < from ? -1 : 1);
  };
  const movingAt = moving ? keys.indexOf(moving) : -1;
  // PLAN POL1: Reduce Motion: a removed row is gone at once (no copy kept in the list) and Motion moves
  // nothing, not even for the one frame of a layout change.
  const reduce = useReducedMotionLive();
  return (
    <section className={styles.review} data-after-deck="" data-testid={done ? 'ready-list' : 'review-list'} {...(done ? { 'aria-label': 'Ready to go' } : { 'aria-labelledby': 'review-title' })}>
      {/* Every card decided: the screen's title says "Ready to go" and the list is the screen. */}
      {!done && (
        <h2 id="review-title" className={styles.title}>
          Your list
        </h2>
      )}
      <MotionConfig reducedMotion={reduce ? 'always' : 'never'}>
      <Reorder.Group as="ol" axis="y" values={keys} onReorder={onReorder} className={styles.rows} data-reduce={reduce || undefined}>
        {/* PLAN POL1: a removed row folds away (out of the flow at once) while the rows below glide up
            by transform; Undo grows it back in its place. No mode="popLayout": Motion would inject a
            <style> the CSP refuses; the row steps out by itself (ui/collapse stepOut). */}
        <AnimatePresence initial={false}>
          {items.map((it, i) => (
            <Row key={keyOf(it)} k={keyOf(it)} item={it} block={blockLabel(items, i)} done={done} onDragStart={() => (dragged.current = keyOf(it))} onDragEnd={() => (dragged.current = null)} onMove={() => setMoving(keyOf(it))} canRemove={review.canRemove} onRemove={() => review.remove(i)} />
          ))}
        </AnimatePresence>
      </Reorder.Group>
      </MotionConfig>
      <Button variant="link" className={styles.link} onClick={() => setAdding(true)} data-testid="review-add" disabled={!review.offer.length}>
        {review.offer.length ? 'Add an exercise' : 'Nothing else fits here to add'}
      </Button>
      {/* Only when the lib can really build it here, now (never a greyed switch nobody can use). */}
      {review.finisher.shown && (
        <div className={styles.toggles} data-testid="review-finisher">
          <Switch
            label="Abs finisher"
            checked={review.finisher.on}
            hint={review.finisher.on ? 'On: two core moves at the end' : `Two core moves at the end, about ${review.finisher.adds} min more`}
            onChange={review.finisher.set}
          />
        </div>
      )}
      <Button variant="link" className={styles.link} onClick={() => setGearOpen(true)} data-testid="review-gear" disabled={!review.gear.choices.length}>
        {review.gear.off.length ? `Gear for this workout · ${review.gear.off.length} off` : 'Gear for this workout'}
      </Button>
      {review.gear.line && (
        <p className={styles.line} data-testid="review-gear-line">
          {review.gear.line}
        </p>
      )}
      <MoveSheet item={movingAt >= 0 ? (items[movingAt] ?? null) : null} at={movingAt} of={items.length} canUp={review.canMove(movingAt, -1)} canDown={review.canMove(movingAt, 1)} onMove={(by) => review.move(movingAt, by)} onClose={() => setMoving(null)} />
      <AddSheet open={adding} options={review.offer} onPick={(c) => (review.add(c), setAdding(false))} onClose={() => setAdding(false)} />
      <GearSheet open={gearOpen} gear={review.gear} onClose={() => setGearOpen(false)} />
    </section>
  );
}

type RowProps = { k: string; item: QuickItem; block: string | null; done: boolean; onDragStart: () => void; onDragEnd: () => void; onMove: () => void; canRemove: boolean; onRemove: () => void };

function Row({ k, item, block, done, onDragStart, onDragEnd, onMove, canRemove, onRemove }: RowProps) {
  const drag = useDragControls();
  // Reduce Motion (SPEC 13.2): no drag, the handle's tap opens Move, and rows change place at once.
  const reduce = useReducedMotionLive();
  // PLAN POL1: picked up: the card lifts (LIFT, its shadow layer fades in) until it settles on the drop.
  const [lifted, setLifted] = useState(false);
  // A removed row still folding away is no part of the list any more (no test id, hidden, no taps).
  const present = useIsPresent();
  const row = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => (present || !row.current ? undefined : stepOut(row.current)), [present]);
  return (
    <Reorder.Item
      ref={row}
      as="li"
      value={k}
      dragListener={false}
      dragControls={drag}
      // PLAN POL1: Reduce Motion: rows are simply in their new places, nothing moves.
      transition={reduce ? INSTANT : GLIDE}
      initial={reduce ? false : { opacity: 0, scale: COLLAPSE.leaveScale }}
      animate={{ opacity: 1, scale: 1, transition: reduce ? INSTANT : COLLAPSE_TWEEN }}
      exit={reduce ? undefined : { opacity: 0, scale: COLLAPSE.leaveScale, transition: COLLAPSE_TWEEN }}
      whileDrag={reduce ? undefined : { scale: LIFT.scale }}
      onDragStart={() => {
        setLifted(true);
        onDragStart();
      }}
      onDragEnd={() => {
        setLifted(false);
        onDragEnd();
      }}
      data-dragging={lifted || undefined}
      className={styles.row}
      data-testid={present ? 'review-row' : undefined}
      data-exercise={present ? item.id : undefined}
      data-block={block ?? undefined}
      {...(present ? {} : { 'aria-hidden': true, inert: '' })}
    >
      <button type="button" className={styles.handle} aria-label={`Move ${item.name}`} data-testid="review-handle" onPointerDown={(e) => !reduce && drag.start(e)} onClick={onMove}>
        <GripVertical aria-hidden width={20} height={20} />
      </button>
      <span className={styles.text}>
        <span className={styles.name}>{item.name}</span>
        <span className={`${styles.sets} num`} data-testid={done ? 'ready-sets' : 'review-sets'}>
          {itemLine(item)}
          {/* Q5 known issue: why two rows move together, in the cards' words ("Pair", "Circuit"). */}
          {block && <span data-testid="review-block"> · {block}</span>}
        </span>
      </span>
      <button type="button" className={`${styles.remove} pressable`} aria-label={canRemove ? `Remove ${item.name} from this workout` : `${item.name}: the last one stays`} data-testid="review-remove" disabled={!canRemove} onClick={onRemove}>
        <XIcon width={20} height={20} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </Reorder.Item>
  );
}
