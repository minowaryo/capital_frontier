import { ECONOMY, END_AGE, INDUSTRIES, INDUSTRY_IDS, JOBS, NATIONS, ORIGINS, SKILLS, YEARS_PER_TURN } from '../data/rules.ts'
import { isRetired, netWorth, pendingEvents, stockValue } from '../engine/game.ts'
import type { Action, GameState, TurnReport } from '../engine/types.ts'
import { CareerPanel } from './CareerPanel.tsx'
import { cr, signedCr, tone } from './format.ts'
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
  const turn = (game.age - 20) / YEARS_PER_TURN + 1
  const totalTurns = (END_AGE - 20) / YEARS_PER_TURN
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
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
        {game.lastReport ? <ReportPanel report={game.lastReport} /> : <FirstTurnHint />}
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
        ニュースの前兆を読んで、上がりそうな業種の株を買う／下がりそうな業種を避けるのが基本です。学習して能力を4以上にすれば、年収の高い専門職に転職できます。
      </p>
    </div>
  )
}

/** "What happened and why" for the last 3 years. */
function ReportPanel({ report }: { report: TurnReport }) {
  const income = report.salary + report.pension + report.dividends
  const delta = report.netWorthAfter - report.netWorthBefore
  return (
    <div className={styles.panel}>
      <h2>
        この3年の結果（{report.fromAge}→{report.toAge}歳）
      </h2>
      <table className={styles.table}>
        <tbody>
          {report.salary > 0 ? <Row label="給与（3年分）" value={report.salary} /> : null}
          {report.pension > 0 ? <Row label="年金（3年分）" value={report.pension} /> : null}
          <Row label="配当" value={report.dividends} />
          <Row label="生活費" value={-report.livingCost} />
          {report.interest > 0 ? <Row label="借金の利息" value={-report.interest} /> : null}
          <Row label="現金収支" value={income - report.livingCost - report.interest} strong />
          <Row label="保有株の値動き" value={report.holdingsPnl} strong />
          <Row label="純資産の増減" value={delta} strong />
        </tbody>
      </table>
      {report.trainedSkill ? (
        <p className={styles.small}>{SKILLS[report.trainedSkill].name}の学習が身についた。</p>
      ) : null}
      <h3>株価の動き</h3>
      <p className={styles.small}>
        {INDUSTRY_IDS.map((id) => {
          const c = report.priceChanges[id]
          const diff = c.after - c.before
          return (
            <span key={id} className={styles[tone(diff)]} style={{ marginRight: '1rem' }}>
              {INDUSTRIES[id].name} {c.before}→{c.after}
            </span>
          )
        })}
      </p>
    </div>
  )
}

function Row({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return (
    <tr>
      <th>{label}</th>
      <td className={`num ${styles[tone(value)]}`}>{strong ? <strong>{signedCr(value)}</strong> : signedCr(value)}</td>
    </tr>
  )
}
