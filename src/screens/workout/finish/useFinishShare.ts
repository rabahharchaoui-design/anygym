// Share for the finish screen (PLAN M18b): the summary image is made on the phone once the screen has
// settled, so a tap on Share opens the share sheet at once (Safari wants it inside the tap). Web Share
// with the file where the phone can, else a download (lib/shareFile, the run card's path).
import { useEffect, useRef, useState } from 'react';
import type { WorkoutEarned } from '../../../db/finishEarned';
import { badgeName, finishBadges, tierText } from '../../../lib/badges';
import { formatTotalCompact } from '../../../lib/load';
import { shareOrDownload, type ShareOutcome } from '../../../lib/shareFile';
import { shareCardFile, type ShareSummary } from './shareCard';

/** The date and the numbers only: never the workout's name, the gym, the city or a place. */
export function shareSummary(e: WorkoutEarned, root: ParentNode | null): ShareSummary {
  const at = e.savedAt ?? Date.now();
  return {
    date: new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    ...(e.lifted > 0 ? { total: formatTotalCompact(e.lifted, e.unit) } : {}),
    sets: String(e.sets),
    ...(e.time && e.time.minutes !== null ? { time: e.time.words } : {}),
    badges: finishBadges(e.badges.map((b) => b.id)).shown.map((id) => {
      const t = tierText(id);
      // The picture already decoded on screen, when it is (offline: the name alone).
      const img = root?.querySelector<HTMLImageElement>(`[data-badge="${id}"] img`);
      return { label: badgeName(id), ...(t ? { tier: t } : {}), ...(img?.complete && img.naturalWidth > 0 ? { picture: img } : {}) };
    }),
  };
}

/** PLAN M18d: the badge pictures on screen finish decoding first, so the card carries the art; one that fails is left out (its square is drawn). */
const decoded = (root: ParentNode | null): Promise<unknown> =>
  Promise.all(Array.from(root?.querySelectorAll<HTMLImageElement>('[data-badge] img') ?? []).map((img) => img.decode().catch(() => undefined)));

const said = (o: ShareOutcome): string => (o === 'downloaded' ? 'Saved to your phone' : o === 'needs-tap' ? 'Tap again to share' : '');

export function useFinishShare(earned: WorkoutEarned | undefined, root: React.RefObject<HTMLElement | null>, settled: boolean, sessionId: string) {
  const [note, setNote] = useState('');
  const file = useRef<File | null>(null);
  const make = () => (earned ? decoded(root.current).then(() => shareCardFile(shareSummary(earned, root.current), `AnyGym-workout-${sessionId.slice(0, 8)}.png`)) : Promise.resolve(null));
  useEffect(() => {
    if (!settled || !earned) return;
    let live = true;
    void make().then((f) => {
      if (live) file.current = f;
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled, earned]);
  const share = async () => {
    setNote('');
    const f = file.current ?? (await make());
    if (!f) return setNote('Could not make the picture');
    file.current = f;
    setNote(said(await shareOrDownload(f)));
  };
  return { share, note };
}
