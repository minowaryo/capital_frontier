import { ECONOMY, END_AGE, INDUSTRIES, INDUSTRY_IDS, JOBS, NATIONS, ORIGINS, SKILLS, START_AGE, YEARS_PER_TURN } from '../data/rules.ts'
import { isRetired, netWorth, pendingEvents, stockValue } from '../engine/game.ts'
import type { Action, EconomyState, GameState, TurnReport } from '../engine/types.ts'
import { CareerPanel } from './CareerPanel.tsx'
import { cr, num, pctChange, signedCr, tone } from './format.ts'
import { MarketPanel } from './MarketPanel.tsx'
import { NewsList } from './NewsList.tsx'
import { Badge, Card, Delta, Meter, Stat, type BadgeTone } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  error: string | null
  dispatch: (action: Action) => void
  onDismissError: () => void
}

const ECONOMY_TONE: Record<EconomyState, BadgeTone> = { boom: 'up', normal: 'neutral', recession: 'down' }

/**
 * Play screen (ui-guidelines §3.1): fixed status bar on top, reading column (news, results)
 * on the left, acting column (market, career) on the right, fixed "advance" bar at the bottom.
 */
export function GameScreen({ game, error, dispatch, onDismissError }: Props) {
  const nextAge = game.age + YEARS_PER_TURN
  const report = game.lastReport

  return (
    <>
      <StatusBar game={game} />

      <main className={styles.page}>
        <div className={styles.columns}>
          <div className={styles.readColumn}>
            <NewsCard game={game} />
            {report ? <ReportCard game={game} report={report} /> : <FirstTurnHint />}
          </div>
          <div className={styles.actColumn}>
            <MarketPanel game={game} dispatch={dispatch} />
            <CareerPanel game={game} dispatch={dispatch} />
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

      <footer className={styles.bottombar}>
        <div className={styles.bottombarInner}>
          <span className={styles.bottomNote}>売買・学習・転職を終えたら</span>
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

function StatusBar({ game }: { game: GameState }) {
  const turn = (game.age - START_AGE) / YEARS_PER_TURN + 1
  const totalTurns = (END_AGE - START_AGE) / YEARS_PER_TURN
  const worth = netWorth(game)
  const report = game.lastReport
  const worthDelta = report ? report.netWorthAfter - report.netWorthBefore : 0
  const retired = isRetired(game.age)

  return (
    <header className={styles.topbar}>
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
          <Stat label="株式" className={styles.hideSp}>
            {cr(stockValue(game))}
          </Stat>
          <Stat label="景気">
            <Badge tone={ECONOMY_TONE[game.world.economy]}>{ECONOMY[game.world.economy].name}</Badge>
          </Stat>
        </div>
        <div className={styles.whoami}>
          {NATIONS[game.world.nationId].name}・{ORIGINS[game.player.originId].name}
          <br />
          {retired ? '年金生活' : JOBS[game.player.jobId].name}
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
    <Card title="ニュース" aside={`${game.age}歳の時点`}>
      <NewsList news={game.news} yearsLeft={yearsLeft} />
      {pending.length > 0 ? (
        <>
          <h3 className={styles.subTitle}>ほかに結果待ちの前兆</h3>
          <ul className={styles.newsList}>
            {pending.map((p) => (
              <li key={p.eventId} className={`${styles.newsItem} ${styles.newsOmen}`}>
                <Badge tone="omen">前兆</Badge>
                <span className={styles.newsText}>
                  {p.omen}
                  {p.clue ? <span className={styles.newsSub}>続報：{p.clue}</span> : null}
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

function FirstTurnHint() {
  return (
    <Card title="最初の3年">
      <p className={styles.note}>
        ニュースの前兆を読んで、上がりそうな業種の株を買い、下がりそうな業種を避けるのが基本です。6年先に結果が出る前兆には途中で「続報」が入り、結末の手掛かりになります（外れることもあります）。
      </p>
      <p className={styles.note}>
        学習して能力を4以上にすれば、年収の高い専門職に転職できます。学習費は能力が上がるほど高くなります。
      </p>
    </Card>
  )
}

/** Turn result in the fixed order of rules §12.1. */
function ReportCard({ game, report }: { game: GameState; report: TurnReport }) {
  const delta = report.netWorthAfter - report.netWorthBefore
  const deltaPct = report.netWorthBefore > 0 ? ` (${pctChange(report.netWorthBefore, report.netWorthAfter)})` : ''
  const resolved = game.eventRecords.filter((r) => r.resolvedAge === report.toAge)
  return (
    <Card title="この3年の結果" aside={`${report.fromAge}→${report.toAge}歳`}>
      <table className={styles.ledger}>
        <tbody>
          {report.pension > 0 ? <Row label="年金（3年分）" value={report.pension} /> : <Row label="給与（3年分）" value={report.salary} />}
          <Row label="配当" value={report.dividends} />
          <Row label="生活費" value={-report.livingCost} />
          {report.interest > 0 ? <Row label="借金の利息" value={-report.interest} /> : null}
        </tbody>
      </table>
      {report.trainedSkill ? (
        <p className={styles.note}>
          <Badge tone="accent">成長</Badge> {SKILLS[report.trainedSkill].name}の学習が身につき、
          {game.player.skills[report.trainedSkill]} になった。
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
                text={`${INDUSTRIES[w.industryId].name}に${w.modifier > 0 ? '追い風' : '逆風'}${w.held > 0 ? `（${num(w.held)}株保有）` : ''}`}
              />
            ))}
          </span>
        </p>
      ))}
      <div>
        <h3 className={styles.subTitle}>株価の動き</h3>
        <div className={styles.chips}>
          {INDUSTRY_IDS.map((id) => {
            const c = report.priceChanges[id]
            return <Delta key={id} value={c.after - c.before} text={`${INDUSTRIES[id].name} ${pctChange(c.before, c.after)}`} />
          })}
        </div>
      </div>
      <table className={styles.ledger}>
        <tbody>
          <Row label="うち保有株の値動き" value={report.holdingsPnl} />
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
