import { useEffect, useMemo, useState } from 'react';
import { QUICK_DEPS } from '../../data/quick';
import { SWAP_DATA } from '../../data/patterns';
import type { EquipmentId } from '../../db/types';
import type { GymKit } from '../../lib/picker';
import { conceptMinutes, metaLine, type QuickInput } from '../../lib/quick';
import { builderPool, type BuilderCard } from '../../lib/quickBuilder';
import { withNotes } from '../../lib/quickNotes';
import { FINISHER_OFF, absFinisher, finisherIntact, addItem, addable, applyGear, canMove, gearChoices, gearKit, keepTop, leftOutLine, moveBy, withoutIds } from '../../lib/quickReview';
import type { Curating, useDeck } from './useDeck';

// PLAN Q5 (SPEC 20.3): what the review list under the deck can do, every number from the lib
// (lib/quickReview.ts, lib/quickBuilder.ts): the order (the workout starts in it; kept with the deck
// across a reload), Remove (the deck's own rule and Undo), an exercise added from the builder's pool,
// the abs finisher (only when the gym has sure core moves for it) and the gear for this workout only.
// Never for a plan day (Your plan, Preview): a plan day starts as the plan has it.

const sameAs = SWAP_DATA.sameAs;

export function useReview(deck: ReturnType<typeof useDeck>, input: QuickInput | null, gym: GymKit | null) {
  const { stage, setStage } = deck;
  const [gearLine, setGearLine] = useState<string | null>(null);
  const off = useMemo(() => stage?.gearOff ?? [], [stage?.gearOff]);
  const kit = useMemo(() => (gym ? gearKit(gym, off) : null), [gym, off]);
  // The builder's own pool at the gear picked: its gates (sure gear, sure demo, the never list, Go easy on).
  const pool = useMemo<BuilderCard[]>(() => (input && kit ? builderPool({ ...input, base: { ...input.base, gym: kit } }, QUICK_DEPS).cards : []), [input, kit]);
  const on = !!stage && !stage.plan;
  const items = stage?.items ?? [];
  const finisherIds = stage?.finisher ?? [];
  const finisherOn = finisherIds.length > 0;
  const finisher = useMemo(() => absFinisher(pool, withoutIds(items, finisherIds), sameAs), [pool, items, finisherIds]); // eslint-disable-line react-hooks/exhaustive-deps
  // The finisher's ids are left as they were by Remove and the gear filter, so this sees what left.
  // On, and the list changed so it no longer holds (one of its moves removed, or swapped by the gear
  // filter): it turns off, its other moves leave, and the line above the card says so once.
  useEffect(() => {
    if (!stage?.finisher?.length || finisherIntact(stage.items, stage.finisher)) return;
    const gone = stage.finisher;
    setStage((c) => (c ? { ...c, items: withNotes(withoutIds(c.items, gone), QUICK_DEPS), finisher: [], index: Math.min(c.index, withoutIds(c.items, gone).length) } : c));
    deck.setNotice((n) => (n ? { ...n, text: `${n.text}. ${FINISHER_OFF}` } : { id: Date.now(), text: FINISHER_OFF, stays: true }));
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps
  const offer = useMemo(() => addable(pool, items, sameAs), [pool, items]);
  const gear = useMemo(() => (gym ? gearChoices(items, SWAP_DATA, gym, off) : []), [gym, items, off]); // eslint-disable-line react-hooks/exhaustive-deps

  /** One change to the list: the why lines are worked out again and the card on top stays on top. */
  const change = (make: (c: Curating) => Partial<Curating> & { items: Curating['items'] }) =>
    setStage((c) => {
      if (!c) return c;
      const next = make(c);
      return { ...c, ...next, changed: true, items: withNotes(next.items, QUICK_DEPS), index: next.index ?? keepTop(c.items, c.index, next.items) };
    });

  const move = (i: number, by: -1 | 1) => change((c) => ({ items: moveBy(c.items, i, by) }));
  const add = (card: BuilderCard) => change((c) => ({ items: addItem(c.items, card, sameAs) }));
  const setFinisher = (want: boolean) =>
    change((c) => {
      if (!want) return { items: withoutIds(c.items, c.finisher ?? []), finisher: [] };
      return finisher.ok ? { items: [...c.items, ...finisher.items], finisher: finisher.items.map((it) => it.id) } : { items: c.items };
    });
  const setGear = (id: EquipmentId, use: boolean) => {
    if (!stage || !gym) return;
    const nextOff = use ? off.filter((e) => e !== id) : [...off, id];
    const kitNow = gearKit(gym, nextOff);
    const r = applyGear(stage.items, stage.index, SWAP_DATA, kitNow, (_item, list) => {
      const at = list.indexOf(_item);
      return deck.swapAt({ ...stage, items: [...list] }, at, kitNow)?.items[at] ?? null;
    });
    // Never an empty workout: the gear stays on and the line says why.
    if (!r.items.length) return setGearLine('Nothing here fits without it, so it stays on.');
    setGearLine(leftOutLine(r.out));
    setStage({ ...stage, changed: true, gearOff: nextOff, items: withNotes(r.items, QUICK_DEPS), index: stage.index >= stage.items.length ? r.items.length : r.index });
  };

  const minutes = stage ? conceptMinutes({ items: stage.items, ...(stage.plan ? { plan: stage.plan } : {}) }) : 0;
  return {
    on,
    items,
    minutesLine: stage ? metaLine(stage.items, minutes) : '',
    move,
    canMove: (i: number, by: -1 | 1) => i >= 0 && canMove(items, i, by),
    canRemove: items.length > 1,
    remove: deck.removeAt,
    removeNote: deck.removeNote,
    offer,
    add,
    /** Shown only while on or while the lib can build one for this list and gear right now. */
    finisher: { on: finisherOn, shown: finisherOn || finisher.ok, adds: finisher.ok ? finisher.adds : null, set: setFinisher },
    gear: { choices: gear, off, line: gearLine, set: setGear, clearLine: () => setGearLine(null) },
  };
}

export type Review = ReturnType<typeof useReview>;
