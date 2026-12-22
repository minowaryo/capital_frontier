import { PEOPLE } from '../data/people.ts'
import { useMemo, useState } from 'react'
import { ECONOMY, END_AGE, JOBS, MILESTONES, NATIONS, ORIGINS, RANKS, SHIFTS, SKILL_IDS, SKILLS, TRENDS } from '../data/rules.ts'
import { lifeScores, netWorth } from '../engine/game.ts'
import type { ShiftId, TrendId } from '../engine/types.ts'
import type { GameState, WorthParts } from '../engine/types.ts'
import { cr, cssVar, num, signedCr } from './format.ts'
import { LifeLinesCard } from './LifeLinesCard.tsx'
import { PILLAR_NAME } from './pillarText.ts'
import { PILLAR_IDS } from '../data/pillars.ts'
import { placementName, stakeWords } from './land.ts'
import { LAND_TEXT, OTHER_LAND_PEOPLE } from '../data/landText.ts'
import { idleLife, otherLandLives } from '../engine/bot.ts'
import { legacyLines } from './family.ts'
import { regionName } from './regions.ts'
import { SHOPS } from '../data/possessions.ts'
import { Badge, Card, Delta, SceneImage, type BadgeTone } from './parts.tsx'
import { DreamCard } from './DreamCard.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  onRestart: () => void
}

/**
 * End-of-life summary (rules §12, §17.5). Focus: who this life was (the one-line summary), the four pillars
 * and the lines of a life. Money is one pillar; its course and the prediction review stay folded below.
 */
export function ResultScreen({ game, onRestart }: Props) {
  const finalWorth = netWorth(game)
  const peak = Math.max(1, ...game.history.map((h) => Math.abs(h.netWorth)))
  const start = game.history[0].netWorth

  return (
    <>
      <main className={styles.page}>
        <section className={`${styles.card} ${styles.hero}`}>
          <SceneImage src="/images/stage-80.webp" alt="80歳、庭の椅子に座って町を眺める後ろ姿" fallbackClass={styles.sceneFallback} className={styles.sceneResult} />
          <div className={styles.heroBody}>
            <span className={styles.eyebrow}>
              人生の終わりに ― {NATIONS[game.world.nationId].name}・{ORIGINS[game.player.originId].name}に生まれた人生
            </span>
            <h1 className={styles.heroLine}>{lifeSummary(game)}</h1>
            {/* What the life leaves (rules §20.4.4). */}
            {legacyLines(game).map((line) => (
              <p key={line} className={styles.note}>
                {line}
              </p>
            ))}
            <p className={styles.note}>
              20歳の {cr(start)} から{start >= 100 && finalWorth > 0 ? ` ${(finalWorth / start).toFixed(1)} 倍に` : '始めた人生'}。最後の仕事は
              {JOBS[game.player.jobId].name}、能力は {SKILL_IDS.map((id) => `${SKILLS[id].name} ${game.player.skills[id]}`).join(' / ')}。
            </p>
          </div>
        </section>

        <DreamCard game={game} />

        <LastYears game={game} />

        <LifeScores game={game} />

        <OtherLands game={game} />

        <LifeLinesCard game={game} />

        <div className={styles.grid2}>
          <ErasLived game={game} />
          <Card title="達成したこと">
            {game.milestones.length === 0 ? (
              <p className={styles.muted}>中間目標の達成はなかった。</p>
            ) : (
              <ul className={styles.reviewList}>
                {game.milestones.map((m) => (
                  <li key={m.id} className={styles.reviewItem}>
                    <span className={styles.logAge}>{m.age}歳</span>
                    <span>{MILESTONES[m.id].name}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <LifeRecord game={game} />
        <div className={`${styles.grid2} ${styles.gridTop}`}>
          <Card title="純資産の推移" aside="万Cr">
            <details className={styles.howto}>
              <summary>3年ごとの純資産を見る（{cr(finalWorth)} で終わった）</summary>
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
            </details>
          </Card>

          <PredictionReview game={game} />
        </div>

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

const WORTH_PARTS: readonly (keyof WorthParts)[] = ['cash', 'stocks', 'town', 'shops']

function worthPartName(game: GameState, part: keyof WorthParts): string {
  if (part === 'stocks') return game.player.land === 'town' ? '株' : '持ち分'
  return { cash: '現金', town: '町のマス', shops: '店' }[part]
}

/**
 * 最後の3年 (rules §17.5, backlog CX-11): the life ends straight on this screen, so the last turn's result would
 * otherwise go unseen. Net worth before and after, which parts moved, and the events that ended in those years.
 */
function LastYears({ game }: { game: GameState }) {
  const report = game.lastReport
  if (!report) return null
  const delta = report.netWorthAfter - report.netWorthBefore
  const moved = WORTH_PARTS.map((part) => ({ part, change: report.worth.after[part] - report.worth.before[part] }))
    .filter((m) => m.change !== 0)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
  const resolved = game.eventRecords.filter((r) => r.resolvedAge === report.toAge)
  return (
    <Card title="最後の3年" aside={`${report.fromAge}→${report.toAge}歳`}>
      <p className={styles.lead}>
        純資産 {cr(report.netWorthBefore)} → {cr(report.netWorthAfter)}（<Delta value={delta} text={signedCr(delta)} />）
        {moved.length > 0 ? `。いちばん大きく動いたのは${worthPartName(game, moved[0].part)}（${signedCr(moved[0].change)}）` : ''}。
      </p>
      {moved.length > 0 ? (
        <table className={styles.ledger}>
          <tbody>
            {moved.map((m) => (
              <tr key={m.part}>
                <th>{worthPartName(game, m.part)}</th>
                <td className="num">
                  {cr(report.worth.before[m.part])} → {cr(report.worth.after[m.part])} <Delta value={m.change} text={signedCr(m.change)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {resolved.map((r) => (
        <p key={r.eventId} className={styles.note}>
          <Badge tone="result">結末</Badge> {report.toAge - r.omenAge}年前の「{r.omenText}」→ <strong>{r.outcomeText}</strong>
        </p>
      ))}
    </Card>
  )
}

/**
 * 人生の記録 (Fable review F-8): the player's own lines first; the world's lines (event outcomes, eras)
 * are folded and shown muted on request, so one's own life does not drown among them.
 */
function LifeRecord({ game }: { game: GameState }) {
  const [showWorld, setShowWorld] = useState(false)
  const worldCount = game.lifeLog.filter((e) => e.kind === 'world').length
  const entries = showWorld ? game.lifeLog : game.lifeLog.filter((e) => e.kind === 'self')
  return (
    <Card
      title="人生の記録"
      aside={
        worldCount > 0 ? (
          <button type="button" className={styles.linkButton} aria-pressed={showWorld} onClick={() => setShowWorld(!showWorld)}>
            {showWorld ? '自分のことだけにする' : `世界の出来事も見る（${worldCount}件）`}
          </button>
        ) : null
      }
    >
      <ol className={styles.lifeLog}>
        {entries.map((entry, i) => (
          <li key={i} className={entry.kind === 'world' ? styles.logWorld : ''}>
            <span className={styles.logAge}>{entry.age}歳</span>
            {entry.kind === 'world' ? <span className={styles.logTag}>世界</span> : null}
            {entry.text}
          </li>
        ))}
      </ol>
    </Card>
  )
}

/** 「地方で、パートナーと暮らし、持ち家とネットの雑貨店を持って80歳を迎えた。」 (Fable review F-7): who, where, what. */
function lifeSummary(game: GameState): string {
  const p = game.player
  // The partner by name (rules §19): 「ソウと41年暮らし」.
  const name = p.partner ? PEOPLE[p.partner.personId].name : ''
  const withWhom =
    p.partner?.status === 'living' ? `${name}と${p.partner.married ? '結婚して' : ''}${END_AGE - p.partner.since}年暮らし` : p.partner ? `${name}と交際しながら` : 'ひとりで暮らし'
  const owned = [p.tiles.some((t) => t.use === 'live') ? '持ち家' : '', p.tiles.some((t) => t.use !== 'live') ? `町のマス${p.tiles.filter((t) => t.use !== 'live').length}つ` : '', ...p.shops.map((s) => SHOPS[s.shopId].name)].filter(Boolean)
  return `${regionName(p.region)}で、${withWhom}、${owned.length ? `${owned.join('と')}を持って` : ''}${END_AGE}歳を迎えた。`
}

/**
 * The four pillars of a life (rules §17.5, replacing the four axes of §12.4): money, health, purpose, bonds,
 * each with its title. Health, purpose and bonds show their course from 20 to 80. Career, prediction and
 * freedom stay below as other measures.
 */
function LifeScores({ game }: { game: GameState }) {
  const s = lifeScores(game)
  const history = game.player.pillarHistory
  const others = [
    { label: '仕事', title: s.career.title, detail: `${JOBS[s.career.jobId].name}で${RANKS[s.career.bestRank].name}` },
    {
      label: '予測',
      title: s.prediction.title,
      detail: s.prediction.ratio === null ? '大きな波は来なかった' : `波 ${s.prediction.caught + s.prediction.dodged}/${s.prediction.caught + s.prediction.missed + s.prediction.dodged + s.prediction.hit} を当てた・かわした`,
    },
    { label: '自由', title: s.freedom.title, detail: s.freedom.fireAge === null ? '配当と副業で暮らせる日は来なかった' : `${s.freedom.fireAge}歳で配当と副業が生活費を上回った` },
  ]
  return (
    <Card title="この人生の4本柱">
      <div className={styles.axes}>
        <div className={styles.axis}>
          <span className={styles.statLabel}>お金</span>
          <strong className={styles.axisTitle}>{s.assets.title}</strong>
          <span className={`${styles.axisWorth} ${s.assets.value < 0 ? styles.down : ''}`}>{cr(s.assets.value)}</span>
          <span className={styles.jobReq}>80歳の純資産</span>
        </div>
        {PILLAR_IDS.map((id) => (
          <div key={id} className={styles.axis}>
            <span className={styles.statLabel}>{PILLAR_NAME[id]}</span>
            <strong className={styles.axisTitle}>{s.pillars[id].title}</strong>
            <span className={styles.jobReq}>一生の平均 {s.pillars[id].average}</span>
            <span className={styles.spark} role="img" aria-label={`${PILLAR_NAME[id]}の移り変わり：20歳 ${history[0][id]}、80歳 ${history[history.length - 1][id]}`}>
              {history.map((h, i) => (
                <span key={i} className={styles.sparkBar} style={cssVar('--h', `${Math.max(4, h[id])}%`)} />
              ))}
            </span>
          </div>
        ))}
      </div>
      <div className={styles.axesMinor}>
        {others.map((a) => (
          <div key={a.label} className={styles.axisMinor}>
            <span className={styles.statLabel}>{a.label}</span>
            <strong>{a.title}</strong>
            <span className={styles.jobReq}>{a.detail}</span>
          </div>
        ))}
      </div>
    </Card>
  )
}

/**
 * 同じ時代を生きた人と比べる (rules §21.4): the player's own start lived without choosing anything (S13), and the
 * people born in the other two lands, lived by the computer in the same world, set beside the player by the four pillars.
 */
function OtherLands({ game }: { game: GameState }) {
  // Three whole lives: worked out once per finished game.
  const lives = useMemo(() => otherLandLives(game), [game])
  const idle = useMemo(() => idleLife(game), [game])
  const rows = [
    { key: 'me', name: 'あなた', note: `${LAND_TEXT[game.player.birthLand].name}に生まれた`, scores: lifeScores(game) },
    { key: 'idle', name: '何もしなかったあなた', note: '同じ生まれで、何も選ばなかったら', scores: lifeScores(idle) },
    ...lives.map(({ land, life }) => ({
      key: land,
      name: OTHER_LAND_PEOPLE[land].name,
      note: `${LAND_TEXT[land].name}に生まれた`,
      scores: lifeScores(life),
    })),
  ]
  return (
    <Card title="同じ時代を生きた人と比べる" aside="同じ世界の出来事と値動きの中で">
      <table className={styles.ledger}>
        <thead>
          <tr>
            <th />
            <th>お金</th>
            {PILLAR_IDS.map((id) => (
              <th key={id}>{PILLAR_NAME[id]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th>
                {r.name}
                <span className={styles.jobReq}>{r.note}</span>
              </th>
              <td>
                {r.scores.assets.title}
                <span className={styles.jobReq}>{cr(r.scores.assets.value)}</span>
              </td>
              {PILLAR_IDS.map((id) => (
                <td key={id}>
                  {r.scores.pillars[id].title}
                  <span className={styles.jobReq}>平均 {r.scores.pillars[id].average}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

/** 「あなたが生きた時代」: trends and shifts with their cash effect on this life. */
function ErasLived({ game }: { game: GameState }) {
  return (
    <Card title="あなたが生きた時代">
      {game.eras.length === 0 ? (
        <p className={styles.muted}>大きな時代の流れはなかった。</p>
      ) : (
        <ul className={styles.reviewList}>
          {game.eras.map((e, i) => (
            <li key={i} className={styles.reviewItem}>
              <span className={styles.logAge}>
                {e.startAge}〜{e.endAge ?? END_AGE}歳
              </span>
              <span>
                {e.kind === 'trend' ? TRENDS[e.id as TrendId].name : `${SHIFTS[e.id as ShiftId].name}（${SHIFTS[e.id as ShiftId].stages[e.stage - 1].name}まで）`}
                <span className={styles.newsSub}>
                  {e.impact !== 0 ? `あなたの暮らしへの影響 ${signedCr(e.impact)}` : 'あなたの暮らしへの直接の影響はなかった'}
                  {e.impact !== 0 && e.jobIds.length > 0 ? `（${e.jobIds.map((j) => JOBS[j].name).join('・')}のとき）` : ''}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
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
          <ReviewList game={game} rows={rows.filter((x) => x.kind === 'caught' || x.kind === 'hit')} />
          {rows.some((x) => x.kind === 'missed' || x.kind === 'dodged') ? (
            <details className={styles.howto}>
              <summary>見逃した波・かわした波（{count('missed') + count('dodged')}件）</summary>
              <ReviewList game={game} rows={rows.filter((x) => x.kind === 'missed' || x.kind === 'dodged')} />
            </details>
          ) : null}
        </>
      )}
    </Card>
  )
}

type ReviewRow = { r: GameState['eventRecords'][number]; w: GameState['eventRecords'][number]['waves'][number]; kind: WaveKind }

/** One list of classified waves. Hits and misses that touched holdings come first (f1 review S11). */
function ReviewList({ game, rows }: { game: GameState; rows: ReviewRow[] }) {
  // Named in the land the life ended in (rules §21.3); the values follow the world industries either way.
  const stake = stakeWords(game)
  if (rows.length === 0) return <p className={styles.muted}>保有していた{stake.word}に関わる波はなかった。</p>
  return (
          <ul className={styles.reviewList}>
            {rows.map(({ r, w, kind }, i) => (
              <li key={i} className={styles.reviewItem}>
                <Badge tone={WAVE[kind].tone}>{WAVE[kind].label}</Badge>
                <span>
                  {placementName(game, w.industryId)} {w.modifier > 0 ? '+' : ''}
                  {Math.round(w.modifier * 100)}%
                  <span className={styles.newsSub}>
                    前兆は{r.omenAge}歳のニュース「{r.omenText}」→ {r.resolvedAge}歳「{r.outcomeText}」
                    {w.held > 0 ? `、保有${num(w.held)}${stake.unit}` : ''}
                  </span>
                </span>
              </li>
            ))}
    </ul>
  )
}
