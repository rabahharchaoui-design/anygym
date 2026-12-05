// Which new badges the finish screen shows (PLAN M18b, docs/finish-celebration.md Sequence 6 and
// ALL 12 M18 BADGES): one per tiered family (its highest tier earned), at most 3, then "+N more".
// Pure.
import { BADGE_IDS, TIERS, type BadgeId } from './catalog';

export const FINISH_BADGES_MAX = 3;

export type FinishBadges = { shown: BadgeId[]; more: number };

export function finishBadges(earned: readonly BadgeId[], max = FINISH_BADGES_MAX): FinishBadges {
  const top = new Map<string, BadgeId>();
  const singles: BadgeId[] = [];
  for (const id of BADGE_IDS) {
    if (!earned.includes(id)) continue;
    const tier = TIERS.find((t) => t.id === id);
    if (!tier) singles.push(id);
    else if (!top.has(tier.family) || TIERS.find((t) => t.id === top.get(tier.family))!.tier < tier.tier) top.set(tier.family, id);
  }
  // Catalog order: singles first, then the families' tiers.
  const all = BADGE_IDS.filter((id) => singles.includes(id) || [...top.values()].includes(id));
  return { shown: all.slice(0, max), more: Math.max(0, all.length - max) };
}
