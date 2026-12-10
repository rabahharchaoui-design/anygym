import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { useSearchParams } from 'react-router-dom';
import { chipFor, type Concept, type QuickMinutes } from '../../lib/quick';
import { clearDeck, legacyDeckKey, loadDeck, saveDeck } from './deckMemory';
import type { Curating } from './useDeck';

// PLAN 3.5f round 2: Quick workout across a reload. The minutes picked go into the URL (in place, no
// new history entry), and a URL with other minutes picks them; the open deck
// is saved on every change and, once the ideas are worked out again, the same row at the same
// minutes opens on the same card with the swaps so far. Back (no deck) clears it. Never for Preview.

type Props = {
  minutes: number | null;
  setMinutes: (m: QuickMinutes) => void;
  chip: number;
  preview: boolean;
  /** Every workout a row opens at these minutes, by its row key; null while they are worked out. */
  opens: ReadonlyMap<string, Concept> | null;
  /** The row key of the open deck. */
  openKey: string | null;
  setOpenKey: (key: string) => void;
  stage: Curating | null;
  setStage: Dispatch<SetStateAction<Curating | null>>;
};

export function useKeptDeck({ minutes, setMinutes, chip, preview, opens, openKey, setOpenKey, stage, setStage }: Props) {
  const [params, setParams] = useSearchParams();
  const urlMin = params.get('min');
  // Opened (or navigated) with minutes in the URL: those are the minutes.
  useEffect(() => {
    if (urlMin && !preview) setMinutes(chipFor(Number(urlMin)));
  }, [urlMin, preview, setMinutes]);
  // Minutes picked: the URL says so, so a reload keeps them.
  useEffect(() => {
    if (!minutes || preview || urlMin === String(minutes)) return;
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        next.set('min', String(minutes));
        return next;
      },
      { replace: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minutes, preview]);

  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !opens || preview) return;
    restored.current = true;
    const saved = loadDeck();
    // TF1-quicksettings: a deck kept under its key from before the target rows opens its row now.
    const key = saved && (opens.has(saved.key) ? saved.key : legacyDeckKey(saved.key));
    const concept = saved && key && saved.min === chip ? opens.get(key) : undefined;
    if (saved && key && concept) {
      setOpenKey(key);
      setStage({ ...saved.deck, concept });
    } else clearDeck();
  }, [opens, preview, chip, setStage, setOpenKey]);

  useEffect(() => {
    if (!restored.current || preview) return;
    if (!stage || !openKey) return clearDeck();
    const { concept: _concept, ...deck } = stage;
    saveDeck({ min: chip, key: openKey, deck });
  }, [stage, chip, preview, openKey]);
}
