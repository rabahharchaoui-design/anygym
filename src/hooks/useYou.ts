// PLAN YOU1: what the You tab saves about the person: the name (Name row, giant title) and the
// optional photo (the circle). Screens use these; the saving is in db/profileName.ts and
// db/profilePhoto.ts. Neither ever leaves the phone.
import { setProfileName } from '../db/profileName';
import { getPhoto, removePhoto, restorePhoto, savePhoto } from '../db/profilePhoto';
import type { ProfilePhotoRow } from '../lib/profilePhoto';
import { preparePhoto } from '../lib/profilePhotoEncode';
export { useProfilePhoto, type ProfilePhoto } from './useProfilePhoto';

export const saveName = (raw: string) => setProfileName(raw);

/** The picked file becomes the photo (lib/profilePhotoEncode); throws a PhotoError or a storage error. */
export async function choosePhoto(file: Blob): Promise<void> {
  await savePhoto(await preparePhoto(file));
}

/** A removed photo, as it was stored. */
export type RemovedPhoto = ProfilePhotoRow;

/** Remove, handing back what was removed so Undo can put it back exactly. */
export async function dropPhoto(): Promise<RemovedPhoto | undefined> {
  const was = await getPhoto();
  await removePhoto();
  return was;
}

/** Undo of Remove. Never over a photo chosen since. */
export const putPhotoBack = (row: RemovedPhoto) => restorePhoto(row);
