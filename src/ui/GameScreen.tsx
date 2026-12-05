import { ECONOMY, END_AGE, INDUSTRIES, INDUSTRY_IDS, JOBS, NATIONS, ORIGINS, SKILLS, START_AGE, YEARS_PER_TURN } from '../data/rules.ts'
import { isRetired, netWorth, pendingEvents, stockValue } from '../engine/game.ts'
import type { Action, GameState, TurnReport } from '../engine/types.ts'
import { CareerPanel } from './CareerPanel.tsx'
import { cr, num, pctChange, signedCr, tone } from './format.ts'
import { MarketPanel } from './MarketPanel.tsx'
import { NewsList } from './NewsList.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  error: string | null
  dispatch: (action: Action) => void
  onDismissError: () => void
}

export function GameScreen({ game, error, dispatch, onDismissError }: Props) {
  const turn = (game.age - START_AGE) / YEARS_PER_TURN + 1
  const totalTurns = (END_AGE - START_AGE) / YEARS_PER_TURN
  const pending = pendingEvents(game)
  const nextAge = game.age + YEARS_PER_TURN

  return (
    <section className={styles.screen}>
      <div className={`${styles.panel} ${styles.statusBar}`}>
        <Stat label={`ターン ${turn}/${totalTurns}`} value={`${game.age}歳`} />
        <Stat label="現金" value={cr(game.player.cash)} className={game.player.cash < 0 ? styles.down : ''} />
        <Stat label="株式評価額" value={cr(stockValue(game))} />
        <Stat label="純資産" value={cr(netWorth(game))} />
        <Stat label="景気" value={ECONOMY[game.world.economy].name} />
        <Stat label="仕事" value={isRetired(game.age) ? '年金生活' : JOBS[game.player.jobId].name} />
        <span className={styles.muted}>
          {NATIONS[game.world.nationId].name}・{ORIGINS[game.player.originId].name}
        </span>
      </div>

      {error ? (
        <div className={styles.error} role="alert">
          <span>{error}</span>
          <button type="button" onClick={onDismissError}>
            閉じる
          </button>
        </div>
      ) : null}

      <div className={styles.grid2}>
        <div className={styles.panel}>
          <h2>ニュース</h2>
          <NewsList news={game.news} />
          {pending.length > 0 ? (
            <>
              <h3>結果待ちの前兆</h3>
              <ul className={styles.small}>
                {pending.map((p) => (
                  <li key={p.eventId}>
                    「{p.omen}」 — あと{p.yearsLeft}年ほどで結果が出る
                    {p.clue ? <div className={styles.muted}>最新の続報：{p.clue}</div> : null}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
        {game.lastReport ? <ReportPanel game={game} report={game.lastReport} /> : <FirstTurnHint />}
      </div>

      <MarketPanel game={game} dispatch={dispatch} />
      <CareerPanel game={game} dispatch={dispatch} />

      <div className={styles.advanceRow}>
        <span className={styles.muted}>
          {nextAge >= END_AGE ? 'これが最後のターンです' : `${game.age}歳 → ${nextAge}歳`}
        </span>
        <button type="button" className={styles.primary} onClick={() => dispatch({ type: 'ADVANCE_TIME' })}>
          3年進める
        </button>
      </div>
    </section>
  )
}

function Stat({ label, value, className = '' }: { label: string; value: string; className?: string }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statLabel}>{label}</span>
      <span className={`${styles.statValue} ${className}`}>{value}</span>
    </div>
  )
}

function FirstTurnHint() {
  return (
    <div className={styles.panel}>
      <h2>最初の3年</h2>
      <p className={styles.small}>
        ニュースの前兆を読んで、上がりそうな業種の株を買う／下がりそうな業種を避けるのが基本です。6年先に結果が出る前兆には途中で「続報」が入り、結末の手掛かりになります（外れることもあります）。学習して能力を4以上にすれば、年収の高い専門職に転職できますが、学習費は能力が上がるほど高くなります。
      </p>
    </div>
  )
}

/** Turn result in the fixed order of rules §12.1. */
function ReportPanel({ game, report }: { game: GameState; report: TurnReport }) {
  const delta = report.netWorthAfter - report.netWorthBefore
  const deltaPct = report.netWorthBefore > 0 ? ` (${pctChange(report.netWorthBefore, report.netWorthAfter)})` : ''
  const resolved = game.eventRecords.filter((r) => r.resolvedAge === report.toAge)
  return (
    <div className={styles.panel}>
      <h2>
        この3年の結果（{report.fromAge}→{report.toAge}歳）
      </h2>
      <table className={styles.table}>
        <tbody>
          {report.pension > 0 ? <Row label="年金（3年分）" value={report.pension} /> : <Row label="給与（3年分）" value={report.salary} />}
          <Row label="配当" value={report.dividends} />
          <Row label="生活費" value={-report.livingCost} />
          {report.interest > 0 ? <Row label="借金の利息" value={-report.interest} /> : null}
        </tbody>
      </table>
      {report.trainedSkill ? (
        <p className={styles.small}>
          <span className={styles.up}>▲</span> {SKILLS[report.trainedSkill].name}の学習が身につき、
          {game.player.skills[report.trainedSkill]} になった。
        </p>
      ) : null}
      {resolved.map((r) => (
        <p key={r.eventId} className={styles.small}>
          <span className={styles.muted}>
            {report.toAge - r.omenAge}年前の「{r.omenText}」→{' '}
          </span>
          <strong>{r.outcomeText}</strong>
          {r.waves.map((w) => (
            <span key={w.industryId} className={styles[tone(w.modifier)]}>
              {' '}
              {INDUSTRIES[w.industryId].name} {w.modifier > 0 ? '+' : ''}
              {Math.round(w.modifier * 100)}%{w.held > 0 ? `（${num(w.held)}株保有）` : ''}
            </span>
          ))}
        </p>
      ))}
      <p className={styles.small}>
        {INDUSTRY_IDS.map((id) => {
          const c = report.priceChanges[id]
          return (
            <span key={id} className={styles[tone(c.after - c.before)]} style={{ marginRight: '1rem' }}>
              {INDUSTRIES[id].name} {pctChange(c.before, c.after)}
            </span>
          )
        })}
      </p>
      <table className={styles.table}>
        <tbody>
          <Row label="うち保有株の値動き" value={report.holdingsPnl} />
          <tr>
            <th>純資産</th>
            <td className="num">
              <strong>{cr(report.netWorthAfter)}</strong>{' '}
              <span className={styles[tone(delta)]}>
                {signedCr(delta)}
                {deltaPct}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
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
