// PLAN YOU1: the You tab's photo on the phone (table profilePhoto, schema 13): one row, id 'me'.
// A full phone (PLAN R8/R9): the save frees the exercise picture cache once and tries once more, then
// fails to its caller, who says so. Freeing that cache never touches this table (it is IndexedDB,
// the cache is CacheStorage), so the photo never evicts itself or anything the user made.
import { isPhotoRow, type ProfilePhotoRow } from '../lib/profilePhoto';
import { saveFreeingRoom } from '../lib/storageFull';
import { db as defaultDb, type AnyGymDB } from './schema';

export const getPhoto = (db: AnyGymDB = defaultDb): Promise<ProfilePhotoRow | undefined> => db.profilePhoto.get('me');

/** Keeps `jpeg` (base64, from lib/profilePhotoEncode) as the photo, replacing any other. */
export async function savePhoto(photo: { jpeg: string; bytes: number }, db: AnyGymDB = defaultDb, now = Date.now()): Promise<ProfilePhotoRow> {
  const row: ProfilePhotoRow = { id: 'me', jpeg: photo.jpeg, bytes: photo.bytes, updatedAt: now };
  // Never store what a backup would refuse.
  if (!isPhotoRow(row)) throw new Error('Not a photo');
  await saveFreeingRoom(() => db.profilePhoto.put(row));
  return row;
}

/** Remove: the photo is gone from the phone. */
export const removePhoto = (db: AnyGymDB = defaultDb): Promise<void> => db.profilePhoto.delete('me');

/** Undo of Remove: `row` goes back exactly as it was, unless a newer photo was saved since (that one stays). */
export async function restorePhoto(row: ProfilePhotoRow, db: AnyGymDB = defaultDb): Promise<void> {
  await saveFreeingRoom(() =>
    db.transaction('rw', db.profilePhoto, async () => {
      if (!(await getPhoto(db))) await db.profilePhoto.put(row);
    }),
  );
}
