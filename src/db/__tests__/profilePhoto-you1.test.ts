// PLAN YOU1: the You tab's photo on the phone (schema 13, additive), a full phone, and backup and
// restore with and without a photo (Replace and Merge), refusing a wrong, oversized or non image row.
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getPhoto, removePhoto, restorePhoto, savePhoto } from '../profilePhoto';
import { exportBackup, restoreMerge, restoreReplace } from '../backup';
import { AnyGymDB, SCHEMA_V1, SCHEMA_V10, SCHEMA_V11, SCHEMA_V12, SCHEMA_V2, SCHEMA_V3, SCHEMA_V4, SCHEMA_V5, SCHEMA_V6, SCHEMA_V7, SCHEMA_V8, SCHEMA_V9, SCHEMA_VERSION } from '../schema';
import { DAMAGED, parseBackup } from '../../lib/backup';
import { PHOTO_MAX_BYTES } from '../../lib/profilePhoto';
import { PICTURE_CACHES, freePhotoCache } from '../../lib/photoWarm';

const jpegOf = (n: number, fill = 7) => Buffer.from([0xff, 0xd8, 0xff, ...Array<number>(n - 3).fill(fill)]).toString('base64');
const PHOTO = { jpeg: jpegOf(12_000), bytes: 12_000 };
const OTHER = { jpeg: jpegOf(9_000, 9), bytes: 9_000 };
const noDrafts = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });

let db: AnyGymDB;
let name = '';
let n = 0;
let deleted: string[] = [];
beforeEach(async () => {
  name = `anygym-photo-you1-${n++}`;
  db = new AnyGymDB(name);
  await db.open();
  deleted = [];
  vi.stubGlobal('caches', { delete: async (c: string) => (deleted.push(c), true) });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  db.close();
  await Dexie.delete(name);
});

describe('schema 13: profilePhoto (additive)', () => {
  it('a phone on schema 12 upgrades with every row kept and no photo', async () => {
    db.close();
    await Dexie.delete(name);
    const v12 = new Dexie(name);
    [SCHEMA_V1, SCHEMA_V2, SCHEMA_V3, SCHEMA_V4, SCHEMA_V5, SCHEMA_V6, SCHEMA_V7, SCHEMA_V8, SCHEMA_V9, SCHEMA_V10, SCHEMA_V11, SCHEMA_V12].forEach((s, i) => v12.version(i + 1).stores(s));
    await v12.open();
    await v12.table('profile').put({ id: 'me', name: 'Mira', defaultUnit: 'kg', createdAt: 1 });
    await v12.table('sessions').put({ id: 's1', gymId: 'g1', startedAt: 1000, endedAt: 2000, imported: false });
    await v12.table('badges').put({ id: 'first-workout', earnedAt: 2000, sessionId: 's1' });
    const before: Record<string, string> = {};
    for (const t of v12.tables) before[t.name] = JSON.stringify(await t.toArray());
    v12.close();
    db = new AnyGymDB(name);
    await db.open();
    expect(db.verno).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBe(13);
    for (const t of Object.keys(before)) expect(JSON.stringify(await db.table(t).toArray()), t).toBe(before[t]);
    expect(await db.profilePhoto.count()).toBe(0);
  });
});

describe('save, read and Remove', () => {
  it('holds one row: a new photo replaces the old one, Remove deletes it', async () => {
    expect(await getPhoto(db)).toBeUndefined();
    await savePhoto(PHOTO, db, 10);
    await savePhoto(OTHER, db, 20);
    expect(await db.profilePhoto.count()).toBe(1);
    expect(await getPhoto(db)).toEqual({ id: 'me', ...OTHER, updatedAt: 20 });
    await removePhoto(db);
    expect(await getPhoto(db)).toBeUndefined();
  });
  it('Undo of Remove puts the photo back exactly, but never over a newer one', async () => {
    const was = await savePhoto(PHOTO, db, 10);
    await removePhoto(db);
    await restorePhoto(was, db);
    expect(await getPhoto(db)).toEqual(was);
    await removePhoto(db);
    const newer = await savePhoto(OTHER, db, 20);
    await restorePhoto(was, db);
    expect(await getPhoto(db)).toEqual(newer);
  });
  it('an Undo tapped while a new photo is being saved keeps the new photo', async () => {
    const was = await savePhoto(PHOTO, db, 10);
    await removePhoto(db);
    await Promise.all([restorePhoto(was, db), savePhoto(OTHER, db, 20)]);
    expect((await getPhoto(db))!.jpeg).toBe(OTHER.jpeg);
    await removePhoto(db);
    await Promise.all([savePhoto(OTHER, db, 30), restorePhoto(was, db)]);
    expect((await getPhoto(db))!.jpeg).toBe(OTHER.jpeg);
  });
  it('never stores what a backup would refuse (over the cap, not a JPEG)', async () => {
    await expect(savePhoto({ jpeg: jpegOf(PHOTO_MAX_BYTES + 3), bytes: PHOTO_MAX_BYTES + 3 }, db)).rejects.toThrow();
    await expect(savePhoto({ jpeg: Buffer.from('not a picture').toString('base64'), bytes: 13 }, db)).rejects.toThrow();
    expect(await db.profilePhoto.count()).toBe(0);
  });
});

describe('a full phone (PLAN R8/R9)', () => {
  const fullOnPut = (times: number) => {
    let left = times;
    db.profilePhoto.hook('creating', () => {
      if (left-- > 0) throw quota();
    });
  };
  it('full once: the picture caches go, the photo is saved', async () => {
    fullOnPut(1);
    await savePhoto(PHOTO, db, 10);
    expect(deleted).toEqual([...PICTURE_CACHES]); // R10: every picture cache, never the photo table
    expect((await getPhoto(db))?.bytes).toBe(12_000);
  });
  it('still full: fails honestly to the caller, nothing half saved, the old photo kept', async () => {
    await savePhoto(OTHER, db, 5);
    db.profilePhoto.hook('updating', () => {
      throw quota();
    });
    await expect(savePhoto(PHOTO, db, 10)).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(await getPhoto(db)).toEqual({ id: 'me', ...OTHER, updatedAt: 5 });
  });
  it('freeing the picture caches never touches the photo', async () => {
    await savePhoto(PHOTO, db, 10);
    await freePhotoCache();
    expect(deleted).toEqual([...PICTURE_CACHES]); // R10: every picture cache, never the photo table
    expect(await getPhoto(db)).toEqual({ id: 'me', ...PHOTO, updatedAt: 10 });
  });
});

const roundTrip = async () => {
  const parsed = parseBackup(JSON.stringify(await exportBackup(db, 9000, noDrafts)));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.backup;
};

describe('backup and restore carry the photo', () => {
  it('with a photo: the file holds it as base64 and Replace on a wiped phone brings it back exactly', async () => {
    await db.profile.add({ id: 'me', name: 'Mira', defaultUnit: 'kg', createdAt: 1 });
    await savePhoto(PHOTO, db, 10);
    const b = await roundTrip();
    expect(b.tables.profilePhoto).toEqual([{ id: 'me', jpeg: PHOTO.jpeg, bytes: 12_000, updatedAt: 10 }]);
    await db.profilePhoto.clear();
    await db.profile.clear();
    await restoreReplace(b, db, noDrafts);
    expect(await getPhoto(db)).toEqual({ id: 'me', ...PHOTO, updatedAt: 10 });
    expect((await db.profile.get('me'))?.name).toBe('Mira');
  });
  it('without a photo: the file carries an empty list, and Replace clears the phone’s photo', async () => {
    const b = await roundTrip();
    expect(b.tables.profilePhoto).toEqual([]);
    await savePhoto(OTHER, db, 5);
    await restoreReplace(b, db, noDrafts);
    expect(await getPhoto(db)).toBeUndefined();
  });
  it('an older file without the table: Replace keeps the phone’s photo', async () => {
    const b = await roundTrip();
    const { profilePhoto: _gone, ...older } = b.tables;
    const parsed = parseBackup(JSON.stringify({ ...b, schemaVersion: 12, tables: older }));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.tables.profilePhoto).toBeUndefined();
    await savePhoto(OTHER, db, 5);
    await restoreReplace(parsed.backup, db, noDrafts);
    expect((await getPhoto(db))?.bytes).toBe(9_000);
  });
  it('Merge: adds the file’s photo only when the phone has none', async () => {
    await savePhoto(PHOTO, db, 10);
    const b = await roundTrip();
    await removePhoto(db);
    await restoreMerge(b, db, noDrafts);
    expect((await getPhoto(db))?.bytes).toBe(12_000);
    await savePhoto(OTHER, db, 20);
    await restoreMerge(b, db, noDrafts);
    expect(await getPhoto(db)).toEqual({ id: 'me', ...OTHER, updatedAt: 20 });
  });
  it('refuses an oversized, non image or wrong shape photo, and two rows', async () => {
    const b = await exportBackup(db, 9000, noDrafts);
    const withRows = (rows: unknown) => parseBackup(JSON.stringify({ ...b, tables: { ...b.tables, profilePhoto: rows } }));
    const row = { id: 'me', ...PHOTO, updatedAt: 1 };
    expect(withRows([row]).ok).toBe(true);
    expect(withRows([])).toMatchObject({ ok: true });
    const big = jpegOf(PHOTO_MAX_BYTES + 3);
    for (const bad of [
      [{ ...row, jpeg: big, bytes: PHOTO_MAX_BYTES + 3 }],
      [{ ...row, jpeg: Buffer.from('<svg onload=alert(1)>').toString('base64'), bytes: 21 }],
      [{ ...row, jpeg: 'data:image/jpeg;base64,' + PHOTO.jpeg }],
      [{ ...row, bytes: 1 }],
      [{ ...row, id: 'you' }],
      [{ ...row, url: 'https://example.com/me.jpg' }],
      [row, { ...row, updatedAt: 2 }],
      [PHOTO.jpeg],
      'not a list',
    ]) expect(withRows(bad), JSON.stringify(bad).slice(0, 60)).toEqual({ ok: false, error: DAMAGED });
  });
});
