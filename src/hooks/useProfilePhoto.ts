// PLAN YOU1: the You tab's photo as a picture address the screen can show. The stored base64 JPEG
// becomes a blob: URL made on the phone (never a network address), released when the photo changes.
import { useMemo } from 'react';
import { getPhoto } from '../db/profilePhoto';
import { useLive } from './useLive';

export type ProfilePhoto = { ready: boolean; url: string | null };

function toBlob(b64: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: 'image/jpeg' });
}

/**
 * PLAN PERF1: the picture address of the stored photo, made once per photo and kept while that photo
 * is the one stored (released when it changes), so You drawn again shows it in its first frame.
 */
let made: { jpeg: string; url: string } | null = null;
function urlOf(jpeg: string): string {
  if (made?.jpeg === jpeg) return made.url;
  if (made) URL.revokeObjectURL(made.url);
  made = { jpeg, url: URL.createObjectURL(toBlob(jpeg)) };
  return made.url;
}

export function useProfilePhoto(): ProfilePhoto {
  const live = useLive(() => getPhoto(), [], { key: 'you.photo' });
  const jpeg = live.data?.jpeg ?? null;
  const url = useMemo(() => (jpeg ? urlOf(jpeg) : null), [jpeg]);
  return { ready: live.ready, url };
}
