import { Link, useLocation } from 'react-router-dom';
import { useLeaveSheet } from '../../ui/closeSheet';
import { useNav } from '../../ui/nav';
import { equipmentPath, type CameFrom } from '../../ui/takeTo';
import base from './LoadInput.module.css';

/** The wheel of a gym with no rack: says so and opens that gym's equipment, at the rack. Back returns here. */
export function NoRack({ gymId }: { gymId: string }) {
  const go = useNav();
  const leave = useLeaveSheet();
  const { pathname } = useLocation();
  const to = equipmentPath(gymId);
  const state: CameFrom = { back: pathname, backLabel: pathname.startsWith('/workout/') ? 'Back to workout' : 'Back', rack: true };
  return (
    <div className={base.empty}>
      <p>No dumbbells set for this gym</p>
      <Link
        to={to}
        state={state}
        className={`${base.emptyLink} pressable`}
        onClick={(e) => {
          e.preventDefault();
          leave(() => go(to, { kind: 'push', state }));
        }}
      >
        Set them in Settings
      </Link>
    </div>
  );
}
