// TF1 decision 13 (the owner, Dec 20): redoing the questions, or changing focus, rebuilds from the gym
// that is active now. Its place comes from that gym alone: the place it recorded while that still
// matches its kind, else what its kind says for sure. A no-equipment gym (type 'none') may be an
// outdoors spot or a bodyweight room, so without a record its place stays unsaid (no bad data).
import type { Gym, GymType } from '../../db/types';
import { GYM_TYPE_OF } from './funnel';
import { PLACES, type PlaceAnswer } from './options';

const KNOWN = new Set<string>(PLACES.map((p) => p.id));
const SURE: Partial<Record<GymType, PlaceAnswer>> = { full: 'full', hotel: 'hotel', home: 'home' };

/** The place of a gym, or undefined when the gym does not say. */
export function placeOfGym(gym: Pick<Gym, 'type' | 'place'>): PlaceAnswer | undefined {
  const recorded = gym.place;
  if (recorded !== undefined && KNOWN.has(recorded) && GYM_TYPE_OF[recorded] === gym.type) return recorded;
  return SURE[gym.type];
}
