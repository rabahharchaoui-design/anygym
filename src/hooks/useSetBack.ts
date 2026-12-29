import { setsBack } from '../db/tombstones';
import { useLive } from './useLive';

/** True once any of these deleted sets is back in its workout (null: nothing is asked about). Only ever about the ids given now. */
export function useSetBack(ids: readonly string[] | null): boolean {
  const { data } = useLive(async () => ({ ids, n: ids ? await setsBack(ids) : 0 }), [ids]);
  return data?.ids === ids && data.n > 0;
}
