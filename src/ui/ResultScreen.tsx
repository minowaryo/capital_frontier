import { ECONOMY, INDUSTRIES, JOBS, NATIONS, ORIGINS, SKILL_IDS, SKILLS } from '../data/rules.ts'
import { netWorth } from '../engine/game.ts'
import type { GameState } from '../engine/types.ts'
import { cr, num } from './format.ts'
import styles from './ui.module.css'

interface Props {
  game: GameState
  onRestart: () => void
}

/** End-of-life summary (rules §12). */
export function ResultScreen({ game, onRestart }: Props) {
  const finalWorth = netWorth(game)
  const peak = Math.max(1, ...game.history.map((h) => Math.abs(h.netWorth)))
  const start = game.history[0].netWorth

  return (
    <section className={styles.screen}>
      <header>
        <h1 className={styles.title}>人生の終わりに</h1>
        <p className={styles.subtitle}>
          {NATIONS[game.world.nationId].name}・{ORIGINS[game.player.originId].name}に生まれた人生
        </p>
      </header>

      <div className={styles.panel}>
        <span className={styles.statLabel}>80歳時点の純資産</span>
        <div className={`${styles.big} ${finalWorth < 0 ? styles.down : ''}`}>{cr(finalWorth)}</div>
        <p className={styles.small}>
          20歳の {cr(start)} から{start >= 100 && finalWorth > 0 ? ` ${(finalWorth / start).toFixed(1)} 倍` : ''}。最後の仕事は
          {JOBS[game.player.jobId].name}、能力は{' '}
          {SKILL_IDS.map((id) => `${SKILLS[id].name} ${game.player.skills[id]}`).join(' / ')}。
        </p>
      </div>

      <div className={styles.grid2}>
        <div className={styles.panel}>
          <h2>純資産の推移</h2>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>年齢</th>
                <th>景気</th>
                <th className="num">純資産</th>
                <th style={{ width: '40%' }}></th>
              </tr>
            </thead>
            <tbody>
              {game.history.map((h) => (
                <tr key={h.age}>
                  <td>{h.age}歳</td>
                  <td className={styles.muted}>{ECONOMY[h.economy].name}</td>
                  <td className="num">{num(h.netWorth)}</td>
                  <td>
                    <div
                      className={`${styles.bar} ${h.netWorth < 0 ? styles.barNeg : ''}`}
                      style={{ width: `${(Math.abs(h.netWorth) / peak) * 100}%` }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PredictionReview game={game} />

        <div className={styles.panel}>
          <h2>人生の記録</h2>
          <ol className={`${styles.lifeLog} ${styles.small}`}>
            {game.lifeLog.map((entry, i) => (
              <li key={i}>
                <strong>{entry.age}歳</strong> {entry.text}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className={styles.advanceRow}>
        <button type="button" className={styles.primary} onClick={onRestart}>
          別の人生を生きる
        </button>
      </div>
    </section>
  )
}

type WaveKind = 'caught' | 'missed' | 'dodged' | 'hit'

const WAVE_LABEL: Record<WaveKind, string> = {
  caught: '当てた波',
  missed: '見逃した波',
  dodged: 'かわした波',
  hit: '巻き込まれた波',
}

/** Classifies every resolved wave by whether the player held the industry (rules §12.2). */
function PredictionReview({ game }: { game: GameState }) {
  const rows = game.eventRecords.flatMap((r) =>
    r.waves.map((w) => {
      const kind: WaveKind = w.modifier > 0 ? (w.held > 0 ? 'caught' : 'missed') : w.held > 0 ? 'hit' : 'dodged'
      return { r, w, kind }
    }),
  )
  const count = (k: WaveKind) => rows.filter((x) => x.kind === k).length

  return (
    <div className={styles.panel}>
      <h2>予測の答え合わせ</h2>
      {rows.length === 0 ? (
        <p className={styles.muted}>大きな波は来なかった。</p>
      ) : (
        <>
          <p className={styles.small}>
            当てた {count('caught')} ／ 見逃した {count('missed')} ／ かわした {count('dodged')} ／ 巻き込まれた{' '}
            {count('hit')}
          </p>
          <ul className={`${styles.lifeLog} ${styles.small}`}>
            {rows.map(({ r, w, kind }, i) => (
              <li key={i}>
                <strong className={kind === 'caught' || kind === 'dodged' ? styles.up : styles.down}>
                  {WAVE_LABEL[kind]}
                </strong>
                ：{INDUSTRIES[w.industryId].name} {w.modifier > 0 ? '+' : ''}
                {Math.round(w.modifier * 100)}%
                <span className={styles.muted}>
                  （前兆は{r.omenAge}歳のニュース「{r.omenText}」→ {r.resolvedAge}歳「{r.outcomeText}」
                  {w.held > 0 ? `、保有${num(w.held)}株` : ''}）
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
