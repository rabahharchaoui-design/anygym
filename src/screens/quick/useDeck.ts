// Quick workout's "Curate it" deck (PLAN 3.5a, 3.5b, SPEC 20.3): one exercise per card. Keep (right),
// Swap (left: the same movement pattern this gym surely has, ranked lower next time), Never show (long
// press: something else of the same movement, else it leaves the workout with Undo; PLAN 3.5g: a
// circuit stays one structure). Moved out of QuickScreen as it was (PLAN 3.5g, code organization).
// PLAN 3.5f, many lefts: every left pulls the next best move of the slot's deep ranked pool (the same
// pattern first, then close ones); from the third left on a slot the line offers "Show me 6"; at the true end the
// line says so; the third workout a move is swiped away in asks once "Hide it for good?". Every
// card's why line is a curated fact, worked out again after each change (lib/quickNotes.ts).
// PLAN Q4: Remove (up, or the Remove button): the card leaves this workout only, nothing is remembered,
// with Undo; the last move of a workout stays (the Remove button says so).
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { recordLeft, recordNever, undoNever } from '../../db/quick';
import { SWAP_DATA, countsEachSide } from '../../data/patterns';
import { QUICK_DEPS } from '../../data/quick';
import { hints } from '../../lib/hints';
import { END_LINE, SHOW_SIX_AFTER, dropItem, dropSlot, quickAvoids, safePairs, sixOf, swapItem, swapPool, type Concept, type Option, type PlanPart, type QuickItem } from '../../lib/quick';
import { withNotes } from '../../lib/quickNotes';
import type { GeneratorInput } from '../../lib/generator';
import type { GymKit } from '../../lib/picker';
import type { EquipmentId } from '../../db/types';
import { gearKit, keepTop } from '../../lib/quickReview';
import { restoreItem, undropSlot, unremove } from '../../lib/quickRestore';
import { requiresOf } from '../../lib/swap';
import { hangsBodyweight } from '../../lib/quickStyles';
import type { Decision } from './Deck';
import { UNDO_MS } from '../../lib/undoQueue';
import { useToastTimeout } from '../../ui/useToastTimeout';

export type Curating = {
  concept: Concept;
  items: QuickItem[];
  plan?: PlanPart;
  index: number;
  tried: Record<string, string[]>;
  changed: boolean;
  /** PLAN 3.5f: left swipes per slot (3: "Show me 6"). */
  lefts: Record<string, number>;
  /** PLAN 3.5f: this deck visit, as one workout for "3 lefts across workouts". */
  workout: string;
  /** PLAN 3.5f: the moves (as the workout would start them) hidden with nothing to put in their place, or (Q4) removed. */
  removed: string[];
  /** PLAN Q5: gear turned off for this workout only (never written to the gym). */
  gearOff?: EquipmentId[];
  /** PLAN Q5: the abs finisher's moves while it is on. */
  finisher?: string[];
};

/** One line above the card (round 2, B2): never over the buttons, never swallowing a tap. `retry`: a save failed, Try again. `stays`: kept when the deck is done (Q4, Remove's Undo). */
export type Notice = { id: number; text: string; undo?: () => void; retry?: () => void; stays?: boolean };

/** PLAN Q4: what the Remove button says for a moment when the move on top is the workout's last. */
export const LAST_STAYS = 'Last one stays';

/** The app's words when a save failed (as Settings, Today and the plan screens say it). */
export const SAVE_FAILED = 'Could not save that. Try again.';

export function useDeck(base: GeneratorInput | null, gymKit: GymKit | null, neverNow: string[], setNeverNow: Dispatch<SetStateAction<string[]>>, setError: (e: string) => void) {
  const [stage, setStage] = useState<Curating | null>(null);
  // PLAN Q5: a swap only puts in what the gear picked for this workout allows.
  const off = stage?.gearOff;
  const kit = useMemo(() => (gymKit && off?.length ? gearKit(gymKit, off) : gymKit), [gymKit, off]);
  // The stage as drawn now, for a save that fails after the person moved on (TF1 open bug, Dec 10).
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const [notice, setNotice] = useState<Notice | null>(null);
  // A button's own words for a moment: Swap with nothing to swap in, Remove on the workout's last move.
  const [note, setNote] = useState<{ on: 'swap' | 'remove'; text: string } | null>(null);
  const swapNote = note?.on === 'swap' ? note.text : null;
  const removeNote = note?.on === 'remove' ? note.text : null;
  const [leaving, setLeaving] = useState(false);
  const [fling, setFling] = useState<{ kind: Decision; n: number } | null>(null);
  const [hint, setHint] = useState(() => !hints.seen('deckSwipe'));

  const okFor = useMemo(() => {
    const never = new Set([...(base?.never ?? []), ...neverNow].map(SWAP_DATA.sameAs));
    // 3.5b round 4 (B2): a swap keeps the Go easy on rules every card is built with. 3.5f round 3 (B1):
    // no sure demo is asked for, as in Replace (the card then says "No demo for this one yet").
    return (id: string) => !never.has(SWAP_DATA.sameAs(id)) && !quickAvoids(base?.easyOn, QUICK_DEPS.profile(id));
  }, [base, neverNow]);
  /** The top card's whole ranked pool (PLAN 3.5f): its first is what a left puts in; empty is the true end. */
  const poolFor = (c: Curating): Option[] => {
    const item = c.items[c.index];
    if (!item || !kit) return [];
    return swapPool(item, c.items, [...(c.tried[item.slot] ?? []), item.id], { data: SWAP_DATA, gym: kit, ok: okFor, profile: QUICK_DEPS.profile, nameOf: QUICK_DEPS.name, ...(base?.soft ? { soft: base.soft } : {}) });
  };
  const pool = useMemo(() => (stage ? poolFor(stage) : []), [stage, kit, okFor]); // eslint-disable-line react-hooks/exhaustive-deps
  /** PLAN Q5: the best same movement swap for `item` at `gym` (the gear filter's), or null. */
  const swapAt = (c: Curating, at: number, gym: GymKit): Curating | null => {
    const item = c.items[at];
    if (!item) return null;
    const to = swapPool(item, c.items, [...(c.tried[item.slot] ?? []), item.id], { data: SWAP_DATA, gym, ok: okFor, profile: QUICK_DEPS.profile, nameOf: QUICK_DEPS.name, ...(base?.soft ? { soft: base.soft } : {}) })[0];
    return to ? replaceTop({ ...c, index: at }, to) : null;
  };
  const canSwap = pool.length > 0;
  const top = stage?.items[stage.index];
  const [sixOpen, setSixOpen] = useState(false);
  const [ended, setEnded] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ id: string; name: string } | null>(null);
  /** "Show me N" is offered from the third left on this card's slot whenever one move or more is left (round 3, B1). */
  const sixOffered = !!top && (stage?.lefts[top.slot] ?? 0) >= SHOW_SIX_AFTER && pool.length > 0;
  const six = useMemo(() => sixOf(pool).map((o) => ({ ...o, name: QUICK_DEPS.name(o.id) })), [pool]);
  const atEnd = !!top && ended === top.slot && !canSwap;

  const seenHint = () => {
    if (!hint) return;
    hints.dismiss('deckSwipe');
    setHint(false);
  };

  const slotNames = useRef(new Map<string, string>());
  const replaceTop = (c: Curating, to: Option): Curating => {
    const item = c.items[c.index]!;
    if (!slotNames.current.has(item.slot)) slotNames.current.set(item.slot, item.name);
    // PLAN 3.5b: a superset whose new partner no longer suits it is done as two single moves.
    const items = safePairs(
      c.items.map((it, i) => (i === c.index ? swapItem(item, to.id, QUICK_DEPS.name(to.id), countsEachSide(to.id), slotNames.current.get(item.slot), hangsBodyweight(requiresOf(SWAP_DATA, to.id)), to.close) : it)),
      QUICK_DEPS.profile,
    );
    // PLAN 3.5f: every why line is a curated fact, true of the workout as it is now.
    return { ...c, items: withNotes(items, QUICK_DEPS), changed: true, tried: { ...c.tried, [item.slot]: [...(c.tried[item.slot] ?? []), item.id] } };
  };

  /** Round 3 (B3): the card a left puts in, drawn under the top card while it is dragged left. */
  const incoming = useMemo(() => (stage && pool[0] ? replaceTop(stage, pool[0]).items[stage.index] ?? null : null), [stage, pool]); // eslint-disable-line react-hooks/exhaustive-deps

  const decide = (d: Decision) => {
    seenHint();
    const c = stage;
    if (!c) return;
    if (d === 'keep') return setStage({ ...c, index: c.index + 1 });
    if (d === 'remove') return remove(c);
    const to = pool[0];
    const item = c.items[c.index];
    if (!to || !item) return;
    // A left swipe quietly ranks the one swapped away lower next time (never a ban); the third
    // workout it is swiped away in asks once whether to hide it for good.
    void recordLeft(item.id, c.workout)
      .then((r) => r.ask && setAsk({ id: item.id, name: item.name }))
      .catch(() => undefined);
    const lefts = (c.lefts[item.slot] ?? 0) + 1;
    // From the third left on this slot the line above the card offers "Show me 6" (sixOffered): a
    // button, never a sheet rising by itself in the middle of a run of swipes.
    setStage({ ...replaceTop(c, to), lefts: { ...c.lefts, [item.slot]: lefts } });
  };

  /** A tap in "Show me 6": that move takes the card's place (nothing is ranked lower for it). */
  const pickSix = (o: Option) => {
    setSixOpen(false);
    if (stage) setStage(replaceTop(stage, o));
  };

  /** "Hide it for good?" answered: Hide puts it on the never list; either way it is never asked again. */
  const answerAsk = (hide: boolean) => {
    const a = ask;
    setAsk(null);
    if (!a || !hide) return;
    setNeverNow((n) => [...n, a.id]);
    // TF1 open bug (Dec 10): a failed save is said, never swallowed, and can be tried again.
    saveOrSay(() => recordNever(a.id), () => setNeverNow((n) => n.filter((x) => x !== a.id)), () => setNeverNow((n) => [...n, a.id]));
  };

  /**
   * TF1 open bug (Dec 10, tests/codex-tfa-quick-hide-save.spec.ts): runs a save; when it fails,
   * `undo` takes back what the screen showed and the line above the card says so with Try again,
   * which runs the save once more (`redo` shows it again first).
   */
  const saveOrSay = (save: () => Promise<unknown>, undo: () => void, redo: () => void) => {
    void save().catch(() => {
      undo();
      const id = Date.now();
      setNotice({
        id,
        text: SAVE_FAILED,
        retry: () => {
          setNotice((n) => (n?.id === id ? null : n));
          redo();
          saveOrSay(save, undo, redo);
        },
      });
    });
  };

  // The last card kept (or removed): the buttons fade out while Ready to go comes in (round 2, P8).
  const flyStart = (d: Decision) => {
    if (d !== 'swap' && stage && stage.index === stage.items.length - 1) setLeaving(true);
  };
  useEffect(() => {
    if (stage && stage.index < stage.items.length) setLeaving(false);
    // Round 3 (P3): the deck is done: its notice (and its Undo) goes with it. PLAN Q4: a Remove's Undo stays.
    if (stage && stage.index >= stage.items.length) setNotice((n) => (n?.stays ? n : null));
  }, [stage]);

  const nothingToSwap = () => {
    setNote({ on: 'swap', text: 'No other option here' });
    // PLAN 3.5f: the honest end, in the line above the card, for as long as this card is on top.
    if (top) setEnded(top.slot);
  };
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 1800);
    return () => window.clearTimeout(t);
  }, [note]);

  /** PLAN Q4: a workout keeps at least one move: Remove is for every card but the last one left. */
  const canRemove = !!stage && stage.items.length > 1;
  const nothingToRemove = () => setNote({ on: 'remove', text: LAST_STAYS });

  /** PLAN Q4: the card leaves this workout only (never the never list, never ranked lower), with Undo. */
  const remove = (c: Curating, at = c.index) => {
    const item = c.items[at];
    if (!item || c.items.length < 2) return;
    seenHint();
    // The rest keeps its structure (PLAN 3.5g), and a previewed plan day starts without it (`removed`).
    // PLAN Q5: a row above the top card (from the review list) moves the top card up one place.
    setStage({ ...c, changed: true, index: at < c.index ? c.index - 1 : c.index, removed: [...c.removed, item.origin], items: withNotes(dropItem(c.items, at), QUICK_DEPS), ...(c.plan ? { plan: dropSlot(c.plan, item.slot) } : {}) });
    const id = Date.now();
    setNotice({
      id,
      stays: true,
      text: `${item.name} removed`,
      undo: () => {
        setNotice((n) => (n?.id === id ? null : n));
        // Open bug (Dec 12): only this move comes back, at its place; every decision since stays.
        setStage((now) => (now ? undoRemove(c, at, now) : now));
      },
    });
  };

  /** `c.items[at]` (removed from `c`) back in the deck as it is `now`: on top again when it was on top. */
  const undoRemove = (c: Curating, at: number, now: Curating): Curating => {
    const item = c.items[at]!;
    const back = restoreItem(c.items, at, now.items);
    const items = withNotes(safePairs(back.items, QUICK_DEPS.profile), QUICK_DEPS);
    const top = keepTop(now.items, now.index, items);
    return { ...now, items, index: at === c.index ? Math.min(back.at, top) : top, removed: unremove(now.removed, item.origin), ...(now.plan && c.plan ? { plan: undropSlot(now.plan, item.slot, c.plan) } : {}) };
  };

  const never = () => {
    if (!stage) return;
    seenHint();
    const before = stage;
    const item = stage.items[stage.index];
    if (!item) return;
    setNeverNow((n) => [...n, item.id]);
    // Something else of the same movement takes its place; nothing fits: it leaves the workout, and
    // the line says so with the new time (round 2, B6), never a silent gap.
    const to = pool[0];
    const next: Curating = to
      ? replaceTop(stage, to)
      : // PLAN 3.5g: the rest keeps its structure (a circuit stays a circuit), never a stray pair.
        { ...stage, changed: true, removed: [...stage.removed, item.origin], items: withNotes(dropItem(stage.items, stage.index), QUICK_DEPS), ...(stage.plan ? { plan: dropSlot(stage.plan, item.slot) } : {}) };
    setStage(next);
    const id = Date.now();
    const hidden: Notice = {
      id,
      // PLAN 3.8a (Codex ui-3.5a #5): the line always names the exercise that was hidden.
      // Round 3 (M10): one short line; the new time is in the header's meta line.
      text: `${item.name} hidden`,
      undo: () => {
        setNotice((n) => (n?.id === id ? null : n));
        setNeverNow((n) => n.filter((x) => x !== item.id));
        setStage(before);
        // A failed Undo save is said too: the card is back here, Try again saves it as shown.
        saveOrSay(() => undoNever(item.id), () => undefined, () => undefined);
      },
    };
    setNotice(hidden);
    // TF1 open bug (Dec 10): "hidden" only stays when it was saved. A failed save puts the card back
    // (when nothing else was decided since) and says so; Try again hides it again and saves.
    void recordNever(item.id).catch(() => {
      const back = stageRef.current === next;
      if (back) {
        setNeverNow((n) => n.filter((x) => x !== item.id));
        setStage(before);
      }
      const failId = Date.now();
      setNotice({
        id: failId,
        text: SAVE_FAILED,
        retry: () => {
          setNotice((n) => (n?.id === failId ? null : n));
          if (back) neverRef.current();
          else saveOrSay(() => recordNever(item.id), () => undefined, () => undefined);
        },
      });
    });
  };
  const neverRef = useRef(never);
  neverRef.current = never;

  useToastTimeout(notice, setNotice, () => UNDO_MS);

  const curate = (c: Concept) => {
    setError('');
    setNotice(null);
    setLeaving(false);
    slotNames.current = new Map();
    setSixOpen(false);
    setEnded(null);
    setStage({ concept: c, items: c.items.map((it) => ({ ...it })), ...(c.plan ? { plan: c.plan } : {}), index: 0, tried: {}, changed: false, lefts: {}, workout: `deck-${Date.now()}`, removed: [] });
  };

  /** PLAN Q5: the review list's Remove: any row, the same rule and Undo as the deck's. */
  const removeAt = (at: number) => {
    if (!stage) return;
    if (stage.items.length < 2) return nothingToRemove();
    remove(stage, at);
  };

  return { stage, setStage, notice, setNotice, removeAt, swapAt, okFor, swapNote, removeNote, canRemove, nothingToRemove, leaving, fling, setFling, hint, canSwap, incoming, decide, flyStart, never, nothingToSwap, curate, six, sixOffered, sixOpen, setSixOpen, pickSix, atEnd, endLine: END_LINE, ask, answerAsk };
}
