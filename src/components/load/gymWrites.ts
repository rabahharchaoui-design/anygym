// Where the first use answers (bar weights, stack steps, a machine's start and sides) are saved:
// the app's database. The dev load preview (#/dev/loads) gives its own, so trying the controls
// there never changes the user's gym (Codex audit: the preview wrote into the real active gym).
import { createContext, useContext } from 'react';
import { db, type AnyGymDB } from '../../db/schema';

export const GymWritesDb = createContext<AnyGymDB>(db);
export const useGymWritesDb = (): AnyGymDB => useContext(GymWritesDb);
