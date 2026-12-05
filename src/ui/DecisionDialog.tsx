import { useEffect, useRef } from 'react'
import { JOBS, LAYOFF_OPTIONS, OFFER_OPTIONS, RANKS } from '../data/rules.ts'
import { annualSalary, salaryAt } from '../engine/game.ts'
import type { Action, DecisionOption, GameState, PendingDecision } from '../engine/types.ts'
import { cr, signedCr } from './format.ts'
import { ActButton } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  decision: PendingDecision
  dispatch: (action: Action) => void
}

/**
 * Personal event choice (rules §10.3): layoff or job offer. Modal: time cannot advance until
 * the player picks one (DECISION_PENDING), so the rest of the screen is made inert behind it.
 */
export function DecisionDialog({ game, decision, dispatch }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  // Move keyboard focus into the dialog when it opens (ui-guidelines §8).
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
  }, [decision])

  const layoff = decision.kind === 'layoff'
  const lost = JOBS[decision.jobId].name
  return (
    <div className={styles.backdrop}>
      <div ref={ref} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="decision-title">
        <span className={styles.eyebrow}>{game.age}歳・人生の選択</span>
        <h2 id="decision-title" className={styles.dialogTitle}>
          {layoff ? `${lost}の職を失った` : '引き抜きの誘いが来た'}
        </h2>
        <p className={styles.note}>
          {layoff
            ? '勤め先の人員削減で、仕事がなくなった。次の3年をどう過ごすかを選ぶ。選ぶまで時間は進まない。'
            : `知人の紹介で、別の職から声がかかった。今の役職（${RANKS[game.player.rank].name}）のまま移れる。`}
        </p>
        <div className={styles.optionList}>
          {decision.options.map((option) => (
            <OptionRow key={`${option.id}-${option.jobId ?? ''}`} game={game} option={option} layoff={layoff} dispatch={dispatch} />
          ))}
        </div>
      </div>
    </div>
  )
}

function OptionRow({ game, option, layoff, dispatch }: { game: GameState; option: DecisionOption; layoff: boolean; dispatch: (action: Action) => void }) {
  const action: Action = { type: 'RESOLVE_DECISION', optionId: option.id, ...(option.jobId ? { jobId: option.jobId } : {}) }
  let label: string
  let description: string
  if (layoff) {
    const def = LAYOFF_OPTIONS[option.id as keyof typeof LAYOFF_OPTIONS]
    label = def?.label ?? option.id
    description = def?.description ?? ''
    if (option.id === 'reemploy') description += ` 年収 ${cr(salaryAt(game, 'clerk', 0))}。`
    if (!option.available && option.id === 'independent') description += `（いまの技術は${game.player.skills.tech}）`
  } else if (option.id === 'accept' && option.jobId) {
    const salary = salaryAt(game, option.jobId, game.player.rank)
    label = `${JOBS[option.jobId].name}に移る`
    description = `年収 ${cr(salary)}（今より ${signedCr(salary - annualSalary(game, game.player.jobId))}）`
  } else {
    const def = OFFER_OPTIONS[option.id as keyof typeof OFFER_OPTIONS]
    label = def?.label ?? option.id
    description = def?.description ?? ''
  }
  return (
    <div className={`${styles.optionRow} ${option.available ? '' : styles.optionOff}`}>
      <span>
        <span className={styles.jobName}>{label}</span>
        <span className={styles.jobReq}>{description}</span>
      </span>
      <ActButton game={game} action={action} dispatch={dispatch} variant="primary" showReason={!option.available}>
        これにする
      </ActButton>
    </div>
  )
}
