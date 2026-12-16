// The run summary's badges (PLAN 5.3): one read that also stores what the run earned (db/runEarned.ts,
// never twice), then the ids of the badges this run earned, in catalog order. Undefined while reading;
// a failed read shows no badges (never one the app is not sure was stored).
import { useEffect, useState } from 'react';
import { runBadges } from '../db/runEarned';
import type { BadgeId } from '../lib/badges';

export function useRunBadges(runId: string): BadgeId[] | undefined {
  const [read, setRead] = useState<{ runId: string; ids: BadgeId[] } | null>(null);
  useEffect(() => {
    let live = true;
    void runBadges(runId).then(
      (rows) => live && setRead({ runId, ids: rows.map((b) => b.id) }),
      () => live && setRead({ runId, ids: [] }),
    );
    return () => {
      live = false;
    };
  }, [runId]);
  return read?.runId === runId ? read.ids : undefined;
}
