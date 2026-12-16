import type { CSSProperties } from 'react';
import { levelProgress, levelUpMoment, levelWords, xpGain, xpLines } from '../../../lib/xp';
import type { WorkoutXp } from '../../../hooks/useXp';
import { splitPrinted } from '../../../lib/printedUnit';
import { Odometer } from '../../../ui/Odometer';
import { Particles } from '../../../ui/celebrate';
import { XP_AT } from './playSequence';
import sections from './Sections.module.css';
import styles from './Xp.module.css';

type Props = {
  sessionId: string;
  xp: WorkoutXp;
  /** The celebration is playing this visit: the gain counts up and bursts (the MEDIUM tier). */
  counting: boolean;
};

/**
 * The end of workout XP moment (PLAN 5.2, SPEC 17: "XP pops up gently at the end of a workout"):
 * "+175 XP" (the MEDIUM tier: it counts up with a few ice blue particles while the celebration
 * plays), the level and its name, the progress bar to the next level, and what earned what in
 * plain words. Every number and word comes from lib/xp; nothing is added up here. A level reached
 * here is also the BIG moment (FinishScreen), which settles into the level line.
 */
export function XpSection({ sessionId, xp, counting }: Props) {
  const words = levelWords(xp.after);
  const from = xp.levelUp ? 0 : levelProgress(xp.before).fraction;
  const lines = xpLines(xp.events);
  const gain = xpGain(xp.gain);
  const [value, unit] = splitPrinted(gain);
  const bar = { '--xp-fill': words.fraction.toFixed(4) } as CSSProperties;
  return (
    <section className={`${sections.section} ${styles.xp}`} aria-label="XP" data-testid="finish-xp">
      <h2 className={sections.sectionLabel}>XP</h2>
      <p className={`${styles.gain} num`} data-seq="xp" data-testid="finish-xp-gain">
        <Odometer key={counting ? 'count' : 'still'} value={value} unit={unit || undefined} countUp={counting} delay={XP_AT} stagger={50} />
        {counting ? <Particles count={10} origin={{ x: 0.2, y: 0.5 }} reach={48} delay={XP_AT + 300} className={styles.particles} /> : null}
      </p>
      <div className={styles.level} data-seq="xp" data-celebrate-home={levelUpMoment(`workout:${sessionId}`, xp.levelUp ?? 1).id} data-testid="finish-xp-level">
        {xp.levelUp ? (
          <span className={styles.reached} data-testid="finish-xp-reached">
            New level
          </span>
        ) : null}
        <span className={styles.levelName}>
          <span className="num">{words.level}</span> <span className={styles.name}>{words.name}</span>
        </span>
      </div>
      <div className={styles.track} role="progressbar" aria-label={words.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(words.fraction * 100)} style={bar} data-testid="finish-xp-bar">
        <span className={styles.fill} data-seq="xp-bar" data-from={from.toFixed(4)} data-to={words.fraction.toFixed(4)} />
      </div>
      <p className={styles.toNext} data-seq="xp" data-testid="finish-xp-next">
        {words.toNext}
      </p>
      <ul className={styles.lines} data-seq="xp" data-testid="finish-xp-lines">
        {lines.map((l) => (
          <li key={l.key} className={styles.line} data-testid="finish-xp-line">
            <span>{l.what}</span>
            <span className="num">{l.xp}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
