import { PILLAR_IDS } from '../data/pillars.ts'
import { netWorth } from '../engine/game.ts'
import type { GameState, PillarId } from '../engine/types.ts'
import { cr, cssVar, signedCr } from './format.ts'
import { Card, Delta } from './parts.tsx'
import { driftText, PILLAR_NAME, pillarEffects } from './pillarText.ts'
import styles from './ui.module.css'

const signed = (d: number) => (d > 0 ? `+${d}` : `−${Math.abs(d)}`)

/**
 * 「この3年のあなた」 (rules §17): the four pillars of a life, how each moved in the last three years and why,
 * and what the current value does to the rest of the life. Every choice works through these four.
 */
export function PillarsCard({ game }: { game: GameState }) {
  const report = game.lastReport
  const now = game.player.pillars
  const worth = netWorth(game)
  const worthDelta = report ? report.netWorthAfter - report.netWorthBefore : 0

  return (
    <Card title={report ? 'この3年のあなた' : '今のあなた'} aside={report ? `${report.fromAge}→${report.toAge}歳` : `${game.age}歳`}>
      <div className={styles.pillars}>
        <div className={styles.pillarRow}>
          <span className={styles.pillarName}>お金</span>
          <span className={styles.pillarMoney}>
            <span>純資産 {cr(worth)}</span>
            {report ? <Delta value={worthDelta} text={signedCr(worthDelta)} /> : null}
          </span>
        </div>
        {PILLAR_IDS.map((id) => (
          <PillarRow key={id} id={id} game={game} value={now[id]} />
        ))}
      </div>
    </Card>
  )
}

function PillarRow({ id, game, value }: { id: PillarId; game: GameState; value: number }) {
  const report = game.lastReport
  const steps = report ? report.pillars.steps.filter((s) => s.pillar === id) : []
  // The whole move since the last report: the turn's drift plus choices made since (events, actions).
  const before = report ? report.pillars.before[id] : value
  const delta = value - before
  const effects = pillarEffects(id, game.player.pillars)
  const low = effects.some((e) => e.tone === 'down')
  return (
    <div className={styles.pillarRow}>
      <span className={styles.pillarName}>{PILLAR_NAME[id]}</span>
      <span
        className={`${styles.pillarBar} ${low ? styles.pillarBarLow : ''}`}
        role="meter"
        aria-label={PILLAR_NAME[id]}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        style={cssVar('--w', `${value}%`)}
      />
      <span className={`num ${styles.pillarValue}`}>{value}</span>
      <span className={styles.pillarDelta}>{report && delta !== 0 ? <Delta value={delta} text={signed(delta)} /> : null}</span>
      {steps.length > 0 || effects.length > 0 ? (
        <span className={styles.pillarWhy}>
          {steps.map((s, i) => (
            <span key={i} className={styles.pillarStep}>
              {driftText(s.reason)} {signed(s.amount)}
            </span>
          ))}
          {effects.map((e) => (
            <span key={e.text} className={e.tone === 'up' ? styles.pillarEffectUp : styles.pillarEffectDown}>
              {e.tone === 'up' ? '▲' : '▼'} {e.text}
            </span>
          ))}
        </span>
      ) : null}
    </div>
  )
}
