// TF1 decision 13 (the owner, Dec 20): redoing the questions, or changing focus, rebuilds from the gym
// that is active now. Its place comes from that gym alone: the place it recorded while that still
// matches its kind, else what its kind says for sure. Only two kinds are sure: a hotel gym is a hotel
// gym, a home gym is home. A full gym may have been "Full gym" or "Mix of everything", and a type 'none'
// gym an outdoors spot or a bodyweight room, so without a record their place stays unsaid (no bad data).
import type { Gym, GymType } from '../../db/types';
import { GYM_TYPE_OF } from './funnel';
import { PLACES, type PlaceAnswer } from './options';

const KNOWN = new Set<string>(PLACES.map((p) => p.id));
const SURE: Partial<Record<GymType, PlaceAnswer>> = { hotel: 'hotel', home: 'home' };

const recordedPlace = (gym: Pick<Gym, 'type' | 'place'>): PlaceAnswer | undefined =>
  gym.place !== undefined && KNOWN.has(gym.place) && GYM_TYPE_OF[gym.place] === gym.type ? gym.place : undefined;

/** The place of a gym, or undefined when the gym does not say. */
export function placeOfGym(gym: Pick<Gym, 'type' | 'place'>): PlaceAnswer | undefined {
  return recordedPlace(gym) ?? SURE[gym.type];
}

/** A place of the gym's own kind, for the intake's equipmentFor only (which preset the kit was given for). */
const KIND_PLACE: Record<GymType, PlaceAnswer> = { full: 'full', hotel: 'hotel', home: 'home', none: 'outdoors' };

/**
 * What a redo's kit was given for: the gym's place when said, else a place of its kind. Never shown and
 * never the place answer: it only lets the place question, answered with a place of the same kind (Full
 * gym or Mix at a full gym), keep the gym's own kit instead of a preset (funnel.ts setAnswer).
 */
export function kitPlaceOf(gym: Pick<Gym, 'type' | 'place'>): PlaceAnswer {
  return recordedPlace(gym) ?? KIND_PLACE[gym.type];
}
