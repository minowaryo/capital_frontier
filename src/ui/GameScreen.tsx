import { useRef, useState } from 'react'
import { ECONOMY, END_AGE, INDUSTRY_IDS, JOBS, MILESTONES, NATIONS, ORIGINS, RANKS, SKILLS, START_AGE, YEARS_PER_TURN } from '../data/rules.ts'
import { currentEras, isCompanyJob, isRetired, netWorth, pendingEvents, stockValue } from '../engine/game.ts'
import type { Action, EconomyState, GameState, TurnReport } from '../engine/types.ts'
import { ActTabs } from './ActTabs.tsx'
import { ChangeToast } from './ChangeToast.tsx'
import { tileName, type ChangeChip } from './changeText.ts'
import { DecisionDialog } from './DecisionDialog.tsx'
import { DreamCard } from './DreamCard.tsx'
import { DREAMS } from '../data/dreams.ts'
import { cr, num, pctChange, signedCr, tone } from './format.ts'
import { SHOPS } from '../data/possessions.ts'
import { NewsList } from './NewsList.tsx'
import { PillarsCard } from './PillarsCard.tsx'
import { TownEventDialog } from './TownEventDialog.tsx'
import { townRevealEvents } from './lifeImages.ts'
import { regionName } from './regions.ts'
import { shopFlowText } from './shops.ts'
import { historyEra, stageAt } from './history.ts'
import { landScene, placementName, placementNoun, stakeWords } from './land.ts'
import { omenImage } from './omenImages.ts'
import { Badge, Card, Delta, Meter, OmenThumb, Stat, type BadgeTone } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  error: string | null
  changes: { id: number; list: ChangeChip[] }
  dispatch: (action: Action) => void
  onDismissError: () => void
}

const ECONOMY_TONE: Record<EconomyState, BadgeTone> = { boom: 'up', normal: 'neutral', recession: 'down' }

/**
 * Play screen (ui-guidelines §3.1): fixed status bar on top, reading column (news, results)
 * on the left, acting column (market, career) on the right, fixed "advance" bar at the bottom.
 */
export function GameScreen({ game, error, changes, dispatch, onDismissError }: Props) {
  const nextAge = game.age + YEARS_PER_TURN
  const report = game.lastReport
  const decision = game.player.decision
  const actRef = useRef<HTMLDivElement>(null)
  // A town event's end lands once per report, after any pending choice is made (P4-7 (3)).
  const [seenTown, setSeenTown] = useState<string | null>(null)
  const townEvents = townRevealEvents(report)
  const townKey = `${game.seed}-${report?.toAge ?? 0}`
  const townReveal = !decision && townEvents.length > 0 && seenTown !== townKey
  const modal = decision !== null || townReveal

  return (
    <>
      <StatusBar game={game} inert={modal} />

      <main className={styles.page} inert={modal}>
        <div className={styles.columns}>
          <div className={styles.readColumn}>
            <DreamCard game={game} />
            <NewsCard game={game} />
            <PillarsCard game={game} />
            {report ? <ReportCard game={game} report={report} /> : <FirstTurnHint game={game} />}
          </div>
          <div ref={actRef} className={styles.actColumn}>
            <ActTabs game={game} dispatch={dispatch} />
          </div>
        </div>
      </main>

      {error ? (
        <div className={styles.toast} role="alert">
          <span>{error}</span>
          <button type="button" className={styles.toastClose} onClick={onDismissError}>
            閉じる
          </button>
        </div>
      ) : null}

      {!error && !modal ? <ChangeToast chips={changes.list} id={changes.id} /> : null}

      {decision ? <DecisionDialog game={game} decision={decision} dispatch={dispatch} /> : null}
      {townReveal ? <TownEventDialog game={game} events={townEvents} onClose={() => setSeenTown(townKey)} /> : null}

      <footer className={styles.bottombar} inert={modal}>
        <div className={styles.bottombarInner}>
          <span className={styles.bottomNote}>町・人生の行動・時間の使い方を決めたら</span>
          <button type="button" className={`${styles.ghost} ${styles.jumpToTabs}`} onClick={() => actRef.current?.scrollIntoView({ block: 'start' })}>
            やること ↓
          </button>
          <button
            type="button"
            className={styles.primary}
            onClick={() => {
              dispatch({ type: 'ADVANCE_TIME' })
              // New headlines appear at the top; bring them into view (playtest feedback).
              window.scrollTo(0, 0)
            }}
          >
            {nextAge >= END_AGE ? `最後の3年を進める（${END_AGE}歳へ）` : `3年進める（${nextAge}歳へ）`}
          </button>
        </div>
      </footer>
    </>
  )
}

function StatusBar({ game, inert }: { game: GameState; inert: boolean }) {
  const turn = (game.age - START_AGE) / YEARS_PER_TURN + 1
  const totalTurns = (END_AGE - START_AGE) / YEARS_PER_TURN
  const worth = netWorth(game)
  const report = game.lastReport
  const worthDelta = report ? report.netWorthAfter - report.netWorthBefore : 0
  const retired = isRetired(game.age)

  return (
    <header className={styles.topbar} inert={inert}>
      <div className={styles.topbarInner}>
        <div className={styles.lifeStat}>
          <Stat label="年齢" main>
            {game.age}歳
          </Stat>
          <div className={styles.turnBox}>
            <span className={styles.statLabel}>
              ターン {turn}/{totalTurns}
            </span>
            <Meter value={turn} max={totalTurns} label={`ターン ${turn}/${totalTurns}`} />
          </div>
        </div>
        <div className={styles.headerStats}>
          <Stat label="純資産" main>
            {cr(worth)}
          </Stat>
          {report ? <Delta value={worthDelta} text={signedCr(worthDelta)} /> : null}
          <Stat label="現金" className={game.player.cash < 0 ? styles.danger : ''}>
            {cr(game.player.cash)}
          </Stat>
          <Stat label={game.player.land === 'town' ? '株式' : '持ち分'} className={styles.hideSp}>
            {cr(stockValue(game))}
          </Stat>
          <Stat label="時代" className={styles.hideSp}>
            {historyEra(game).name}
          </Stat>
          <Stat label="景気">
            <Badge tone={ECONOMY_TONE[game.world.economy]}>{ECONOMY[game.world.economy].name}</Badge>
          </Stat>
        </div>
        <div className={styles.whoami}>
          {NATIONS[game.world.nationId].name}・{ORIGINS[game.player.originId].name}
          <br />
          {regionName(game.player.region)}・
          {retired
            ? '年金生活'
            : `${JOBS[game.player.jobId].name}${isCompanyJob(game.player.jobId) ? `・${RANKS[game.player.rank].name}` : ''}`}
          {game.player.partner ? (game.player.partner.status === 'living' ? '・パートナーと暮らす' : '・交際中') : ''}
        </div>
      </div>
    </header>
  )
}

function NewsCard({ game }: { game: GameState }) {
  const all = pendingEvents(game)
  const yearsLeft = Object.fromEntries(all.map((p) => [p.eventId, p.yearsLeft]))
  // Events already headlined this turn are not repeated in the waiting list.
  const inNews = new Set(game.news.map((n) => n.eventId).filter(Boolean))
  const pending = all.filter((p) => !inNews.has(p.eventId))
  return (
    <Card title="ニュース" aside={`${historyEra(game).name}・${game.age}歳の時点`} image={landScene(game, historyEra(game).image)}>
      <EraList game={game} />
      <NewsList news={game.news} yearsLeft={yearsLeft} />
      {pending.length > 0 ? (
        <>
          <h3 className={styles.subTitle}>ほかに結果待ちの前兆</h3>
          <ul className={styles.newsList}>
            {pending.map((p) => (
              <li key={p.eventId} className={`${styles.newsItem} ${styles.newsOmen} ${omenImage(p.eventId) ? styles.newsPic : ''}`}>
                <OmenThumb image={omenImage(p.eventId)} />
                <Badge tone="omen">前兆</Badge>
                <span className={styles.newsText}>
                  {p.omen}
                  <span className={styles.newsSub}>関係する{game.player.land === 'town' ? '業種' : '置き場所'}：{p.industries.map((id) => placementName(game, id)).join('・')}</span>
                  {p.clue ? (
                    <span className={styles.newsSub}>
                      {p.clueSource === 'rumor' ? '噂' : '続報'}：{p.clue}
                    </span>
                  ) : null}
                  {p.marketView ? (
                    <span className={styles.newsSub}>
                      市場の見方：{p.marketView.outcomeText ? `「${p.marketView.outcomeText}」が優勢` : '割れている'}
                    </span>
                  ) : null}
                </span>
                <span className={styles.countdown}>あと{p.yearsLeft}年</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Card>
  )
}

function FirstTurnHint({ game }: { game: GameState }) {
  return (
    <Card title="最初の3年">
      <p className={styles.note}>
        まず町を見てみましょう。どこに住み、どのマスを持つかで、健康やつながりが変わります。時間の配分と人生の行動で、どんな人生にするかを決めます。{stakeWords(game).word}は割合を決めておけば、3 年ごとに自動で整います。
      </p>
      <p className={styles.note}>
        毎ターン10時間を、仕事・学習・人脈・副業に配分します。学習で能力を上げると年収の高い職に転職でき、人脈を育てると続報が当たりやすくなります。
      </p>
    </Card>
  )
}

/** Turn result in the fixed order of rules §12.1. */
function ReportCard({ game, report }: { game: GameState; report: TurnReport }) {
  const delta = report.netWorthAfter - report.netWorthBefore
  const deltaPct = report.netWorthBefore > 0 ? ` (${pctChange(report.netWorthBefore, report.netWorthAfter)})` : ''
  const resolved = game.eventRecords.filter((r) => r.resolvedAge === report.toAge)
  const stage = stageAt(report.toAge)
  const eraBefore = historyEra(game, report.fromAge).name
  const eraNow = historyEra(game, report.toAge).name
  return (
    <Card title="この3年の結果" aside={`${report.fromAge}→${report.toAge}歳`} image={stage}>
      {stage ? <p className={styles.lead}>{stage.text}</p> : null}
      {eraNow !== eraBefore ? (
        <p className={styles.note}>
          <Badge tone="accent">時代</Badge> 「{eraBefore}」が終わり、「{eraNow}」に入った。町の様子が変わっていく。
        </p>
      ) : null}
      <table className={styles.ledger}>
        <tbody>
          {report.pension > 0 ? <Row label="年金（3年分）" value={report.pension} /> : <Row label="給与（3年分）" value={report.salary} />}
          {report.sideIncome > 0 ? <Row label="副業（3年分）" value={report.sideIncome} /> : null}
          {report.partnerIncome > 0 ? <Row label="パートナーの収入" value={report.partnerIncome} /> : null}
          {report.shops.map((r) => (
            <Row key={r.tileId} label={`${SHOPS[r.shopId].name}の利益`} value={r.profit} />
          ))}
          {report.lottery ? (
            <Row label={`宝くじ（${report.lottery.prize ?? 'はずれ'}）`} value={report.lottery.payout} />
          ) : null}
          {report.investment ? <Row label="出資の結果" value={report.investment.payout} /> : null}
          {report.town.rent > 0 ? <Row label="家賃" value={report.town.rent} /> : null}
          <Row label="配当" value={report.dividends} />
          <Row label="生活費" value={-report.livingCost} />
          {report.exerciseCost > 0 ? <Row label="運動の習慣" value={-report.exerciseCost} /> : null}
          {report.interest > 0 ? <Row label="借金の利息" value={-report.interest} /> : null}
        </tbody>
      </table>
      {report.shops.map((r) => (
        <p key={r.tileId} className={styles.note}>
          <Badge tone="neutral">{report.shops.length > 1 ? SHOPS[r.shopId].name : 'お店'}</Badge> 店の時間 {r.hours}
          {r.staff > 0 ? `（雇った人 ${r.staff}）` : ''}・売上 {cr(r.sales)}・固定費 {cr(r.fixedCost)}・利益{' '}
          <Delta value={r.profit} text={signedCr(r.profit)} />。評判 {r.reputationBefore.toFixed(1)} →{' '}
          {r.reputationAfter.toFixed(1)}。{shopFlowText(r, game)}
        </p>
      ))}
      {report.propose ? (
        <p className={styles.note}>
          <Badge tone={report.propose.success ? 'accent' : 'neutral'}>パートナー</Badge>{' '}
          {report.propose.success ? '「一緒に暮らそう」に、うなずいてくれた。これからは二人で暮らす。' : '「まだ早い」と言われた。交際は続く。1ターンたてば、もう一度言える。'}
        </p>
      ) : null}
      {report.portfolio && report.portfolio.trades.length > 0 ? (
        <p className={styles.note}>
          <Badge tone="neutral">運用</Badge> 運用の整え：
          {report.portfolio.trades.map((t) => `${placementName(game, t.industryId)} ${t.quantity > 0 ? '+' : '−'}${num(Math.abs(t.quantity))}${stakeWords(game).unit}`).join('、')}
          、手数料 {cr(report.portfolio.fee)}
          {report.portfolio.refill > 0 ? `。うち手元の備えを埋めるために ${cr(report.portfolio.refill)} 分を売った` : ''}
        </p>
      ) : null}
      {report.town.tiles.map((t) => (
        <p key={t.tileId} className={styles.note}>
          <Badge tone="neutral">町</Badge> {tileName(t.tileId, game)}：値段 {cr(t.priceBefore)} → {cr(t.priceAfter)}
          {t.damageAfter !== t.damageBefore ? `・傷み ${t.damageBefore} → ${t.damageAfter}` : ''}
          {t.rent > 0 ? `・家賃 ${cr(t.rent)}` : ''}
        </p>
      ))}
      {report.eraImpact.total !== 0 ? (
        <p className={styles.note}>
          <Badge tone="neutral">時代の影響</Badge> 上の収入と生活費のうち、時代の流れによる差{' '}
          <Delta value={report.eraImpact.total} text={signedCr(report.eraImpact.total)} />
        </p>
      ) : null}
      {report.skillUps.length > 0 ? (
        <p className={styles.note}>
          <Badge tone="accent">成長</Badge> {report.skillUps.map((id) => `${SKILLS[id].name}が${game.player.skills[id]}に`).join('、')}上がった。
        </p>
      ) : null}
      {report.promotedTo !== null ? (
        <p className={styles.note}>
          <Badge tone="accent">昇進</Badge> {RANKS[report.promotedTo].name}になった。
        </p>
      ) : null}
      {report.networkAfter !== report.networkBefore ? (
        <p className={styles.note}>
          <Badge tone="neutral">人脈</Badge> {report.networkBefore} → {report.networkAfter}
        </p>
      ) : null}
      {resolved.map((r) => (
        <p key={r.eventId} className={styles.note}>
          <Badge tone="result">結末</Badge> {report.toAge - r.omenAge}年前の「{r.omenText}」→ <strong>{r.outcomeText}</strong>
          <span className={styles.chips}>
            {/* Direction only: event modifiers are internal numbers (ui-guidelines §5); the real moves are below. */}
            {r.waves.map((w) => (
              <Delta
                key={w.industryId}
                value={w.modifier}
                text={`${placementName(game, w.industryId)}に${w.modifier > 0 ? '追い風' : '逆風'}${w.held > 0 ? `（${num(w.held)}${stakeWords(game).unit}保有）` : ''}`}
              />
            ))}
          </span>
        </p>
      ))}
      <div>
        <h3 className={styles.subTitle}>{game.player.land === 'town' ? '株価の動き' : '置き場所の値の動き'}</h3>
        <div className={styles.chips}>
          {INDUSTRY_IDS.map((id) => {
            const c = report.priceChanges[id]
            return <Delta key={id} value={c.after - c.before} text={`${placementName(game, id)} ${pctChange(c.before, c.after)}`} />
          })}
        </div>
      </div>
      {/* The dream's gates passed or missed in this advance come first: they are the life's own goal (rules §22.3). */}
      {/* The report's own gates: one passed by an action after this advance is not part of these 3 years (Codex D-03). */}
      {report.dream.passed.map((i) => (
        <p key={`dream-${i}`} className={styles.note}>
          <Badge tone="up">夢の関門</Badge> {DREAMS[game.player.dream.id].gates[i].text}
          {i === 2 ? `。夢「${DREAMS[game.player.dream.id].name}」をかなえた` : ''}
        </p>
      ))}
      {report.dream.missed ? (
        <p className={styles.note}>
          <Badge tone="down">夢の関門</Badge> 「{DREAMS[game.player.dream.id].gates[game.player.dream.gateAges.length].text}」に届かず、夢はここまで
        </p>
      ) : null}
      {/* The rival's moves of this advance, right after the dream's own lines (rules §23.4). */}
      {report.dream.rival.map((line, k) => (
        <p key={`rival-${k}`} className={styles.note}>
          <Badge tone="omen">ライバル</Badge> {line}
        </p>
      ))}
      {game.milestones
        .filter((m) => m.age === report.toAge)
        .map((m) => (
          <p key={m.id} className={styles.note}>
            <Badge tone="up">達成</Badge> {MILESTONES[m.id].name}
          </p>
        ))}
      <table className={styles.ledger}>
        <tbody>
          <Row label={`うち${game.player.land === 'town' ? '保有株' : '持ち分'}の値動き`} value={report.holdingsPnl} />
          <tr className={styles.ledgerTotal}>
            <th>純資産</th>
            <td className="num">
              {cr(report.netWorthAfter)} <Delta value={delta} text={`${signedCr(delta)}${deltaPct}`} />
            </td>
          </tr>
        </tbody>
      </table>
    </Card>
  )
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <tr>
      <th>{label}</th>
      <td className={`num ${styles[tone(value)]}`}>{signedCr(value)}</td>
    </tr>
  )
}

type Era = ReturnType<typeof currentEras>[number]

/** 「今の時代」 with what each era means for the player, direction only (ui-guidelines §5, rules §9.1). */
function EraList({ game }: { game: GameState }) {
  const eras = currentEras(game)
  if (eras.length === 0) return null
  return (
    <ul className={styles.newsList}>
      {eras.map((e) => (
        <li key={`${e.kind}-${e.id}`} className={`${styles.newsItem} ${styles.newsEra}`}>
          <Badge tone="accent">{e.kind === 'trend' ? '時代' : '時代の転換'}</Badge>
          <span className={styles.newsText}>
            <strong>{e.name}</strong>
            {e.stage ? `（${e.stage.name}）` : ''}
            <span className={styles.newsSub}>あなたへの影響：{eraForPlayer(game, e)}</span>
          </span>
          <span className={styles.countdown}>{e.yearsLeft !== null ? `あと${e.yearsLeft}年` : '続く'}</span>
        </li>
      ))}
    </ul>
  )
}

function eraForPlayer(game: GameState, era: Era): string {
  const f = era.forPlayer
  const job = JOBS[game.player.jobId].name
  const working = !isRetired(game.age) && isCompanyJob(game.player.jobId)
  const parts: string[] = []
  if (working && f.salaryMultiplier !== 1) parts.push(`${job}の年収に${f.salaryMultiplier > 1 ? '追い風' : '逆風'}`)
  if (working && f.layoffRisk > 0) parts.push(`${job}は失業の心配あり`)
  if (f.livingCostMultiplier !== 1) parts.push(`生活費が${f.livingCostMultiplier > 1 ? '上がる' : '下がる'}`)
  if (f.sideMultiplier !== 1) parts.push(`副業に${f.sideMultiplier > 1 ? '追い風' : '逆風'}`)
  if (f.pensionMultiplier !== 1) parts.push(`年金が${f.pensionMultiplier > 1 ? '増える' : '減る'}`)
  for (const id of INDUSTRY_IDS) {
    const g = f.industryGrowth[id] ?? 0
    if (g !== 0) parts.push(`${placementNoun(game, id)}に${g > 0 ? '追い風' : '逆風'}`)
  }
  return parts.length > 0 ? parts.join('、') : '今のあなたには直接の影響は小さい'
}
