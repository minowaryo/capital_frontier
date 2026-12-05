import { ECONOMY, INDUSTRIES, JOBS, NATIONS, ORIGINS, SKILL_IDS, SKILLS } from '../data/rules.ts'
import { netWorth } from '../engine/game.ts'
import type { GameState } from '../engine/types.ts'
import { cr, cssVar, num } from './format.ts'
import { Badge, Card, SceneImage, type BadgeTone } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  onRestart: () => void
}

/** End-of-life summary (rules §12). Focus: the final net worth. */
export function ResultScreen({ game, onRestart }: Props) {
  const finalWorth = netWorth(game)
  const peak = Math.max(1, ...game.history.map((h) => Math.abs(h.netWorth)))
  const start = game.history[0].netWorth

  return (
    <>
      <main className={styles.page}>
        <section className={`${styles.card} ${styles.hero}`}>
          <SceneImage src="/images/title.webp" alt="もう一つの地球の街並み" fallbackClass={styles.sceneFallback} className={styles.sceneThin} />
          <div className={styles.heroBody}>
            <span className={styles.eyebrow}>
              人生の終わりに ― {NATIONS[game.world.nationId].name}・{ORIGINS[game.player.originId].name}に生まれた人生
            </span>
            <span className={styles.statLabel}>80歳時点の純資産</span>
            <div className={`${styles.heroName} ${finalWorth < 0 ? styles.down : ''}`}>{cr(finalWorth)}</div>
            <p className={styles.note}>
              20歳の {cr(start)} から{start >= 100 && finalWorth > 0 ? ` ${(finalWorth / start).toFixed(1)} 倍に` : '始めた人生'}。最後の仕事は
              {JOBS[game.player.jobId].name}、能力は {SKILL_IDS.map((id) => `${SKILLS[id].name} ${game.player.skills[id]}`).join(' / ')}。
            </p>
          </div>
        </section>

        <div className={styles.grid2}>
          <Card title="純資産の推移" aside="万Cr">
            <div className={styles.chart}>
              {game.history.map((h) => (
                <div key={h.age} className={styles.chartRow}>
                  <span>{h.age}歳</span>
                  <span className={styles.chartLabel}>{ECONOMY[h.economy].name}</span>
                  <div className={`${styles.bar} ${h.netWorth < 0 ? styles.barNeg : ''}`} style={cssVar('--w', `${(Math.abs(h.netWorth) / peak) * 100}%`)} />
                  <span className="num">{num(h.netWorth)}</span>
                </div>
              ))}
            </div>
          </Card>

          <PredictionReview game={game} />
        </div>

        <Card title="人生の記録">
          <ol className={styles.lifeLog}>
            {game.lifeLog.map((entry, i) => (
              <li key={i}>
                <span className={styles.logAge}>{entry.age}歳</span>
                {entry.text}
              </li>
            ))}
          </ol>
        </Card>
      </main>

      <footer className={styles.bottombar}>
        <div className={styles.bottombarInner}>
          <span className={styles.bottomNote}>次は、別の国・別の家に生まれる</span>
          <button type="button" className={styles.primary} onClick={onRestart}>
            別の人生を生きる
          </button>
        </div>
      </footer>
    </>
  )
}

type WaveKind = 'caught' | 'missed' | 'dodged' | 'hit'

const WAVE: Record<WaveKind, { label: string; tone: BadgeTone }> = {
  caught: { label: '当てた波', tone: 'up' },
  missed: { label: '見逃した波', tone: 'neutral' },
  dodged: { label: 'かわした波', tone: 'up' },
  hit: { label: '巻き込まれた波', tone: 'down' },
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
    <Card title="予測の答え合わせ">
      {rows.length === 0 ? (
        <p className={styles.muted}>大きな波は来なかった。</p>
      ) : (
        <>
          <div className={styles.tally}>
            {(Object.keys(WAVE) as WaveKind[]).map((k) => (
              <Badge key={k} tone={WAVE[k].tone}>
                {WAVE[k].label} {count(k)}
              </Badge>
            ))}
          </div>
          <ReviewList rows={rows.filter((x) => x.kind === 'caught' || x.kind === 'hit')} />
          {rows.some((x) => x.kind === 'missed' || x.kind === 'dodged') ? (
            <details className={styles.howto}>
              <summary>見逃した波・かわした波（{count('missed') + count('dodged')}件）</summary>
              <ReviewList rows={rows.filter((x) => x.kind === 'missed' || x.kind === 'dodged')} />
            </details>
          ) : null}
        </>
      )}
    </Card>
  )
}

type ReviewRow = { r: GameState['eventRecords'][number]; w: GameState['eventRecords'][number]['waves'][number]; kind: WaveKind }

/** One list of classified waves. Hits and misses that touched holdings come first (f1 review S11). */
function ReviewList({ rows }: { rows: ReviewRow[] }) {
  if (rows.length === 0) return <p className={styles.muted}>保有していた株に関わる波はなかった。</p>
  return (
          <ul className={styles.reviewList}>
            {rows.map(({ r, w, kind }, i) => (
              <li key={i} className={styles.reviewItem}>
                <Badge tone={WAVE[kind].tone}>{WAVE[kind].label}</Badge>
                <span>
                  {INDUSTRIES[w.industryId].name} {w.modifier > 0 ? '+' : ''}
                  {Math.round(w.modifier * 100)}%
                  <span className={styles.newsSub}>
                    前兆は{r.omenAge}歳のニュース「{r.omenText}」→ {r.resolvedAge}歳「{r.outcomeText}」
                    {w.held > 0 ? `、保有${num(w.held)}株` : ''}
                  </span>
                </span>
              </li>
            ))}
    </ul>
  )
}
