// PLAN YOU1: the You tab's photo as a picture address the screen can show. The stored base64 JPEG
// becomes a blob: URL made on the phone (never a network address), released when it changes or the
// screen goes.
import { useEffect, useState } from 'react';
import { getPhoto } from '../db/profilePhoto';
import { useLive } from './useLive';

export type ProfilePhoto = { ready: boolean; url: string | null };

function toBlob(b64: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: 'image/jpeg' });
}

export function useProfilePhoto(): ProfilePhoto {
  const live = useLive(() => getPhoto(), []);
  const jpeg = live.data?.jpeg ?? null;
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!jpeg) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(toBlob(jpeg));
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [jpeg]);
  return { ready: live.ready && (!jpeg || url !== null), url: jpeg ? url : null };
}
