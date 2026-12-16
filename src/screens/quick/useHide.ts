// Quick deck's Hide ("Never show me this", remembered; SPEC 20.3), moved out of useDeck as it was
// (code organization), with its saves. The never list is the person's data: a save that fails is
// said with Try again, never swallowed (TF1 open bug, Dec 10); Try again acts on the exercise the
// failed save was for, by id, never on the card on top now (open bug Dec 12); and the newest decision
// on an exercise wins: once Undo put it back, a hide save that fails later, or its Try again, never
// bans it again (open bug Dec 13).
import { useRef, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { QUICK_DEPS } from '../../data/quick';
import { dropItem, dropSlot, type Option } from '../../lib/quick';
import { withNotes } from '../../lib/quickNotes';
import type { Curating, Notice } from './useDeck';

/** The app's words when a save failed (as Settings, Today and the plan screens say it). */
export const SAVE_FAILED = 'Could not save that. Try again.';

type Ctx = {
  stage: Curating | null;
  setStage: Dispatch<SetStateAction<Curating | null>>;
  /** The stage as drawn now, for a save that fails after the person moved on. */
  stageRef: MutableRefObject<Curating | null>;
  setNotice: Dispatch<SetStateAction<Notice | null>>;
  setNeverNow: Dispatch<SetStateAction<string[]>>;
  poolFor: (c: Curating) => Option[];
  replaceTop: (c: Curating, to: Option) => Curating;
  /** useDeck's Remove Undo: `c.items[at]` back in `now`, at its place, as it was. */
  undoRemove: (c: Curating, at: number, now: Curating) => Curating;
  seenHint: () => void;
  ask: { id: string; name: string } | null;
  setAsk: (a: { id: string; name: string } | null) => void;
  /** The never list's saves (db/quick, handed in by useDeck: screens reach the database through it). */
  recordNever: (id: string) => Promise<unknown>;
  undoNever: (id: string) => Promise<unknown>;
};

export function useHide({ stage, setStage, stageRef, setNotice, setNeverNow, poolFor, replaceTop, undoRemove, seenHint, ask, setAsk, recordNever, undoNever }: Ctx) {
  // The newest decision on each exercise's place on the never list (a Hide, its Undo).
  const decisions = useRef({ n: 0, at: new Map<string, number>() });
  const mark = (id: string) => {
    const t = ++decisions.current.n;
    decisions.current.at.set(id, t);
    return t;
  };
  const isLatest = (id: string, t: number) => decisions.current.at.get(id) === t;

  /**
   * TF1 open bug (Dec 10, tests/codex-tfa-quick-hide-save.spec.ts): runs a save; when it fails,
   * `undo` takes back what the screen showed and the line above the card says so with Try again,
   * which runs the save once more (`redo` shows it again first). `still`: false once the person
   * decided again on the same exercise, so neither the failure nor its Try again touches that.
   */
  const saveOrSay = (save: () => Promise<unknown>, undo: () => void, redo: () => void, still: () => boolean = () => true) => {
    void save().catch(() => {
      if (!still()) return;
      undo();
      const id = Date.now();
      setNotice({
        id,
        text: SAVE_FAILED,
        retry: () => {
          setNotice((n) => (n?.id === id ? null : n));
          if (!still()) return;
          redo();
          saveOrSay(save, undo, redo, still);
        },
      });
    });
  };

  /** "Hide it for good?" answered: Hide puts it on the never list; either way it is never asked again. */
  const answerAsk = (yes: boolean) => {
    const a = ask;
    setAsk(null);
    if (!a || !yes) return;
    const t = mark(a.id);
    setNeverNow((n) => [...n, a.id]);
    saveOrSay(() => recordNever(a.id), () => setNeverNow((n) => n.filter((x) => x !== a.id)), () => setNeverNow((n) => [...n, a.id]), () => isLatest(a.id, t));
  };

  /** `c` with `c.items[at]` hidden: something else of the same movement takes its place, else it leaves. */
  const hiddenFrom = (c: Curating, at: number): { next: Curating; to: Option | undefined } => {
    const item = c.items[at]!;
    const to = poolFor({ ...c, index: at })[0];
    if (to) return { next: { ...replaceTop({ ...c, index: at }, to), index: c.index }, to };
    // PLAN 3.5g: the rest keeps its structure (a circuit stays a circuit), never a stray pair.
    return { next: { ...c, changed: true, index: at < c.index ? c.index - 1 : c.index, removed: [...c.removed, item.origin], items: withNotes(dropItem(c.items, at), QUICK_DEPS), ...(c.plan ? { plan: dropSlot(c.plan, item.slot) } : {}) }, to };
  };

  /** Hide's Undo: the hidden move back as it was, at its place; whatever was decided since stays. */
  const unhide = (before: Curating, at: number, to: Option | undefined, now: Curating): Curating => {
    const item = before.items[at]!;
    const put = to ? now.items.findIndex((it) => it.slot === item.slot && it.id === to.id) : -1;
    // Open bug Dec 15 (tests/codex-tfa-hide-swap-undo.spec.ts): the replacement was swapped since, so the
    // slot holds a later choice: that choice stays, Undo only takes the move off the never list.
    if (put === -1 && now.items.some((it) => it.slot === item.slot)) return now;
    const without = put === -1 ? now : { ...now, items: dropItem(now.items, put), index: put < now.index ? now.index - 1 : now.index };
    return undoRemove(before, at, without);
  };

  /** Hide by id (the card on top, or the one a failed save was for). */
  const hide = (id: string) => {
    if (!stage) return;
    seenHint();
    const before = stage;
    const at = stage.items.findIndex((it) => it.id === id);
    const item = stage.items[at];
    const token = mark(id);
    setNeverNow((n) => (n.includes(id) ? n : [...n, id]));
    // No longer in the deck (swapped away since): only its place on the never list is saved.
    if (!item) return saveOrSay(() => recordNever(id), () => undefined, () => undefined, () => isLatest(id, token));
    // Nothing of the same movement fits: it leaves the workout, and the line says so (round 2, B6).
    const { next, to } = hiddenFrom(stage, at);
    setStage(next);
    const noticeId = Date.now();
    setNotice({
      id: noticeId,
      // PLAN 3.8a (Codex ui-3.5a #5): the line always names the exercise that was hidden.
      // Round 3 (M10): one short line; the new time is in the header's meta line.
      text: `${item.name} hidden`,
      undo: () => {
        setNotice((n) => (n?.id === noticeId ? null : n));
        const undone = mark(id);
        setNeverNow((n) => n.filter((x) => x !== id));
        setStage((now) => (now ? unhide(before, at, to, now) : now));
        // A failed Undo save is said too: the card is back here, Try again saves it as shown.
        saveOrSay(() => undoNever(id), () => undefined, () => undefined, () => isLatest(id, undone));
      },
    });
    // "hidden" only stays when it was saved. A failed save puts the card back (when nothing else was
    // decided since) and says so; Try again hides that same exercise again and saves.
    void recordNever(id).catch(() => {
      // Undone (or hidden again) since: the newer decision stands, nothing to say or try again.
      if (!isLatest(id, token)) return;
      const back = stageRef.current === next;
      if (back) {
        setNeverNow((n) => n.filter((x) => x !== id));
        setStage(before);
      }
      const failId = Date.now();
      setNotice({
        id: failId,
        text: SAVE_FAILED,
        retry: () => {
          setNotice((n) => (n?.id === failId ? null : n));
          if (!isLatest(id, token)) return;
          if (back) hideRef.current(id);
          else saveOrSay(() => recordNever(id), () => undefined, () => undefined, () => isLatest(id, token));
        },
      });
    });
  };
  const hideRef = useRef(hide);
  hideRef.current = hide;

  /** Never show the top card (long press, the info sheet's Hide). */
  const never = () => {
    const item = stage?.items[stage.index];
    if (item) hide(item.id);
  };

  return { never, answerAsk };
}
