// You → Rest timer default (PLAN 7.2): the saved choice (90 s until changed) and its saver, for the screen.
import { useProfile } from './useProfile';
import { setRestDefault } from '../db/restDefault';
import { restDefaultOf } from '../lib/restDefault';

export function useRestDefault(): { seconds: number; ready: boolean; save: (seconds: number) => Promise<unknown> } {
  const profile = useProfile();
  return { seconds: restDefaultOf(profile.data?.restDefaultSec), ready: profile.ready, save: (s) => setRestDefault(s) };
}
