// Set types of the set table (split from setTable.ts, PLAN SV2, without behavior change): the
// choices of the "Set type" sheet, their words, and how each is stored (SPEC 2 kinds plus failure).
import type { SetKind } from '../db/types';
import type { Draft } from './draftTypes';

export type SetType = 'normal' | 'warmup' | 'drop' | 'failure';

/** PLAN 3.8: a coach warm up still to do (Draft.auto): its own row, beyond the planned sets. */
export const isAutoWarmUp = (d: Pick<Draft, 'auto' | 'type'> | null | undefined): boolean => !!d && d.auto === true && d.type === 'warmup';

/** The order of the choices in the "Set type" sheet (SPEC 21.1): Normal, Warm up, Drop set, Until you can't. */
export const SET_TYPES: SetType[] = ['normal', 'warmup', 'drop', 'failure'];

/** The word chip on a row's set number: '' for a normal set (never a bare letter, SPEC 13.1). */
export const SET_TYPE_CHIP: Record<SetType, string> = { normal: '', warmup: 'Warm up', drop: 'Drop set', failure: 'All out' };

/** Plain words for screen readers and the type sheet. */
export const SET_TYPE_WORDS: Record<SetType, string> = { normal: 'Normal', warmup: 'Warm up', drop: 'Drop set', failure: 'All out' };

/** One plain line per type for the "Set type" sheet, and the glossary entry its ⓘ opens. */
export const SET_TYPE_INFO: Record<SetType, { line: string; glossary: string }> = {
  normal: { line: 'A regular set. It counts toward beating last time.', glossary: 'normal-set' },
  warmup: { line: 'Lighter, to get ready. It never counts toward progress.', glossary: 'warm-up-set' },
  drop: { line: 'Lower the weight and keep going straight away.', glossary: 'drop-set' },
  failure: { line: "Until you can't do another rep.", glossary: 'until-you-cant' },
};

/** How a type is stored (SPEC 2 kinds plus the failure flag). Warm ups never count for progress. */
export function storedType(t: SetType): { kind: SetKind; failure: boolean } {
  if (t === 'warmup') return { kind: 'warmup', failure: false };
  if (t === 'drop') return { kind: 'drop', failure: false };
  return { kind: 'work', failure: t === 'failure' };
}

export function typeOfSet(set: { kind: SetKind; failure?: boolean }): SetType {
  if (set.kind === 'warmup') return 'warmup';
  if (set.kind === 'drop') return 'drop';
  return set.failure ? 'failure' : 'normal';
}
