// The person's whole never list over the committed data: what they said in the intake and what they hid on a
// card since (Quick, Replace). Up next, Replace, automatic gear swaps and the coach's variation ask this; the plan and Quick builders
// get both lists in their input (screens/quick/quickInput.ts).
import type { Profile } from '../db/types';
import { neverRule } from '../lib/neverList';
import { SWAP_DATA } from './patterns';

type Said = Pick<Profile, 'intake' | 'dislikes'> | undefined;

/** Everything on the person's never list, as saved. */
export const neverListOf = (p: Said): string[] => [...(p?.intake?.never ?? []), ...(p?.dislikes?.never ?? [])];

/** Is this exercise on the person's never list? */
export const neverRuleOf = (p: Said): ((id: string) => boolean) => neverRule(SWAP_DATA, neverListOf(p));
