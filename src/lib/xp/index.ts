// XP and levels (PLAN 5.2, SPEC 17), pure: what earns XP (rules.ts), every event of a stored
// history (events.ts), the level curve and names (levels.ts) and the words (words.ts). Derived on
// every read, never stored. Imported only by lazy screens (the finish screen, You).
export * from './rules';
export { sumXp, xpEvents, xpMomentOf, type XpEvent, type XpHistory, type XpKind, type XpLevelUp, type XpMoment, type XpRun, type XpWorkout } from './events';
export { LEVEL_NAMES, levelName, levelOf, levelProgress, levelReached, levelThreshold, type LevelProgress } from './levels';
export { levelUpMoment, levelWords, xpGain, xpLines, xpNumber, youLine, type LevelWords, type XpLine } from './words';
