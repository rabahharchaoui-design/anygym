// Editing a saved gym's equipment with the intake picker (SPEC 3): every tap saves through
// setGymEquipment. Shared by Settings (GymEquipment) and the gym check on switch (PLAN G1).
import { useRef, useState } from 'react';
import { setGymEquipment } from '../../db/gymList';
import type { DumbbellRange, EquipmentId, Gym, Unit } from '../../db/types';

export type EquipmentEdit = {
  /** A tap in the picker: the new list. Dumbbells back on brings back the rack typed here, in the same unit only. */
  onChange: (next: EquipmentId[]) => void;
  /** A complete rack typed under the dumbbells. */
  onRange: (r: DumbbellRange | undefined) => void;
  /** The last save failed. */
  error: boolean;
};

export function useEquipmentEdit(gym: Gym | undefined): EquipmentEdit {
  const [error, setError] = useState(false);
  // A range typed here comes back if dumbbells are turned off and on again, but only in the unit it
  // was typed in: after a unit change (here or in another tab) 50 lb never comes back as 50 kg.
  const lastRange = useRef<{ range: DumbbellRange; unit: Unit } | null>(null);
  if (gym?.dumbbellRange) lastRange.current = { range: gym.dumbbellRange, unit: gym.unit };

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
    error,
  };
}
