// You → Rest timer default (PLAN 7.2): the saved choice (90 s until changed) and its saver, for the screen.
import { getProfile } from '../db/intake';
import { setRestDefault } from '../db/restDefault';
import { restDefaultOf } from '../lib/restDefault';
import { useLive } from './useLive';

export function useRestDefault(): { seconds: number; ready: boolean; save: (seconds: number) => Promise<unknown> } {
  const profile = useLive(() => getProfile(), []);
  return { seconds: restDefaultOf(profile.data?.restDefaultSec), ready: profile.ready, save: (s) => setRestDefault(s) };
}
