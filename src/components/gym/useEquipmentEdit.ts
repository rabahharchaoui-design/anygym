// Editing a saved gym's equipment with the intake picker (SPEC 3): every tap saves through
// setGymEquipment. Shared by Settings (GymEquipment) and the gym check on switch (PLAN G1).
import { useRef, useState } from 'react';
import { setGymEquipment } from '../../db/gymList';
import type { DumbbellRange, EquipmentId, Gym, Unit } from '../../db/types';

/** The rack clearRange took away, and the unit it was in. */
export type ClearedRack = { range: DumbbellRange; unit: Unit };

export type EquipmentEdit = {
  /** A tap in the picker: the new list. Dumbbells back on brings back the rack typed here, in the same unit only. */
  onChange: (next: EquipmentId[]) => void;
  /** A complete rack typed under the dumbbells. */
  onRange: (r: DumbbellRange | undefined) => void;
  /**
   * TF1-quicksettings (Settings only; the gym check on switch never calls it): the rack fields hold no
   * complete rack any more (the heaviest cleared): the saved rack goes too, and is not brought back.
   */
  clearRange: () => ClearedRack | null;
  /** Undo of clearRange (open bug Dec 11): puts that exact rack back (setGymEquipment drops it if the unit changed since). */
  restoreRange: (was: ClearedRack) => Promise<void>;
  /** The last save failed. */
  error: boolean;
};

export function useEquipmentEdit(gym: Gym | undefined): EquipmentEdit {
  const [error, setError] = useState(false);
  // A range typed here comes back if dumbbells are turned off and on again, but only in the unit it
  // was typed in: after a unit change (here or in another tab) 50 lb never comes back as 50 kg.
  const lastRange = useRef<{ range: DumbbellRange; unit: Unit } | null>(null);
  // The gym as it is now, for an Undo tapped after more edits.
  const latest = useRef(gym);
  latest.current = gym;
  // The rack just cleared (clearRange) is still on the gym until the save lands: it is not remembered again.
  const cleared = useRef<DumbbellRange | null>(null);
  if (gym?.dumbbellRange && gym.dumbbellRange !== cleared.current) lastRange.current = { range: gym.dumbbellRange, unit: gym.unit };

  const write = (equipment: readonly EquipmentId[], range?: DumbbellRange | null) => {
    if (!gym) return;
    setError(false);
    setGymEquipment(gym.id, equipment, range, undefined, range ? gym.unit : undefined).catch(() => setError(true));
  };
  const remembered = () => (gym && lastRange.current?.unit === gym.unit ? lastRange.current.range : undefined);

  return {
    onChange: (next) => write(next, gym && next.includes('dumbbells') && !gym.dumbbellRange ? remembered() : undefined),
    onRange: (r) => {
      if (r && gym) write(gym.equipment, r);
    },
    clearRange: () => {
      if (!gym?.dumbbellRange) return null;
      cleared.current = gym.dumbbellRange;
      lastRange.current = null;
      write(gym.equipment, null);
      return { range: gym.dumbbellRange, unit: gym.unit };
    },
    restoreRange: async (was) => {
      const now = latest.current;
      if (!now) return;
      await setGymEquipment(now.id, now.equipment, was.range, undefined, was.unit);
    },
    error,
  };
}
