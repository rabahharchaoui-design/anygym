import { lazySheet } from '../../components/LazySheet';
import type { StuckProps } from '../workout/FinishSheets';

/** "Keep the set you deleted?", the workout's own sheet: asked before an empty workout is discarded (useDiscard). */
export const DeletedAskSheet = lazySheet<StuckProps & { open: boolean }>(() => import('../workout/FinishSheets').then((m) => m.UndoStuckSheet), 'Keep it deleted?');
