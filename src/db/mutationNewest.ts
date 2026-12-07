// Which of a workout's pending set changes is the newest of its set and kind (split out of
// db/mutations.ts, unchanged; PLAN 2.0e, 2.0k). Pure.
import type { JournalEntry, MutationIntent } from './types';
import { MEMORY_PREFIX } from './mutationFallback';

/** The logical change an entry belongs to: one set and one kind (edit or type), never both. */
export const mutationKey = (m: MutationIntent): string => `${m.kind}:${m.setId}`;

/**
 * The newest change of each set and kind among `list` (pendingMutations' result): a held copy no
 * stored change covers was registered after every stored one it could see (PLAN 2.0k), so it is the
 * newest; otherwise the stored one with the highest revision. Never decided by comparing clocks
 * across kinds of copies.
 */
export function newestPerKey(list: readonly JournalEntry[]): Map<string, JournalEntry> {
  const out = new Map<string, JournalEntry>();
  for (const e of list) {
    const key = mutationKey(e.mutation!);
    const cur = out.get(key);
    const held = e.id.startsWith(MEMORY_PREFIX);
    if (!cur) out.set(key, e);
    else if (held && !cur.id.startsWith(MEMORY_PREFIX)) out.set(key, e);
    else if (held && cur.id.startsWith(MEMORY_PREFIX)) {
      // Two held copies (Codex 2.0k #2): the one that lists the other as a predecessor (`covers`,
      // stored with it) is newer, whatever either tab's clock said. Only two copies that never saw
      // each other fall back to their time.
      if ((e.covers ?? []).includes(cur.id)) out.set(key, e);
      else if (!(cur.covers ?? []).includes(e.id) && e.at >= cur.at) out.set(key, e);
    } else if (!held && !cur.id.startsWith(MEMORY_PREFIX) && e.rev >= cur.rev) out.set(key, e);
  }
  return out;
}
