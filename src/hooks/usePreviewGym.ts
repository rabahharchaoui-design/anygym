// The dev load preview's own gym (#/dev/loads, VITE_DEV_PREVIEW builds only): a copy of the active
// gym in a separate database, so every answer tried there lands in the copy, never the user's gym.
import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { AnyGymDB } from '../db/schema';
import type { Gym } from '../db/types';

let previewDb: AnyGymDB | null = null;
/** The preview's database, made on first use (never in a shipped screen). */
export const previewGymDb = (): AnyGymDB => (previewDb ??= new AnyGymDB('anygym-dev-preview'));

/** The copy of `real`, live: made fresh each time the preview opens on a gym. Undefined until ready. */
export function usePreviewGym(real: Gym | undefined): Gym | undefined {
  const [gym, setGym] = useState<Gym>();
  const id = real?.id;
  useEffect(() => {
    if (!real) return;
    const db = previewGymDb();
    let sub: { unsubscribe: () => void } | undefined;
    let alive = true;
    void db.gyms.put({ ...real }).then(() => {
      if (alive) sub = liveQuery(() => db.gyms.get(real.id)).subscribe({ next: (g) => alive && g && setGym(g), error: () => {} });
    });
    return () => {
      alive = false;
      sub?.unsubscribe();
    };
    // A new copy only for another gym: the preview's own answers stay while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return gym;
}
