import { useEffect, useRef } from 'react'
import { LIFE_EVENT_TEXT } from '../data/lifeEventText.ts'
import { LINK_BODY_TEXT } from '../data/linkText.ts'
import { JOBS, LAYOFF_OPTIONS, OFFER_OPTIONS, RANKS } from '../data/rules.ts'
import { annualSalary, salaryAt } from '../engine/game.ts'
import type { Action, DecisionOption, GameState, PendingDecision } from '../engine/types.ts'
import { cr, signedCr } from './format.ts'
import { decisionImage } from './lifeImages.ts'
import { ActButton, Badge, SceneImage } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  decision: PendingDecision
  dispatch: (action: Action) => void
}

/**
 * Personal event choice (rules §10.3, §15): layoff, job offer or a life event. Modal: time cannot advance until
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
  const text = decision.kind === 'event' && decision.eventId ? LIFE_EVENT_TEXT[decision.eventId] : null
  const amount = decision.amount ?? 0
  const image = decisionImage(decision.kind, decision.eventId)
  return (
    <div className={styles.backdrop}>
      <div ref={ref} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="decision-title">
        {image ? <SceneImage src={image.src} alt={image.alt} fallbackClass={styles.sceneFallback} className={styles.dialogImage} /> : null}
        <span className={styles.eyebrow}>{game.age}歳・{text ? '人生の出来事' : '人生の選択'}</span>
        <h2 id="decision-title" className={styles.dialogTitle}>
          {text ? text.title : layoff ? `${lost}の職を失った` : '引き抜きの誘いが来た'}
        </h2>
        <p className={styles.note}>
          {text
            ? text.body(amount)
            : layoff
              ? '勤め先の人員削減で、仕事がなくなった。次の3年をどう過ごすかを選ぶ。選ぶまで時間は進まない。'
              : `知人の紹介で、別の職から声がかかった。今の役職（${RANKS[game.player.rank].name}）のまま移れる。`}
        </p>
        {linkLine(decision) ? (
          <p className={styles.note}>
            <Badge tone="accent">つながり</Badge> {linkLine(decision)}
          </p>
        ) : null}
        <div className={styles.optionList}>
          {decision.options.map((option) => (
            <OptionRow
              key={`${option.id}-${option.jobId ?? ''}`}
              game={game}
              option={option}
              layoff={layoff}
              event={text ? { text, amount, costs: decision.costMultiplier } : null}
              dispatch={dispatch}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

/** The line telling which earlier choice called this event (rules §15.12, Fable review F-2). */
function linkLine(decision: PendingDecision): string {
  if (!decision.eventId) return ''
  const eventId = decision.eventId
  return (decision.links ?? []).map((flag) => LINK_BODY_TEXT[`${eventId}:${flag}`] ?? '').join('')
}

type EventText = (typeof LIFE_EVENT_TEXT)[keyof typeof LIFE_EVENT_TEXT]

function OptionRow({
  game,
  option,
  layoff,
  event,
  dispatch,
}: {
  game: GameState
  option: DecisionOption
  layoff: boolean
  event: { text: EventText; amount: number; costs?: number } | null
  dispatch: (action: Action) => void
}) {
  const action: Action = { type: 'RESOLVE_DECISION', optionId: option.id, ...(option.jobId ? { jobId: option.jobId } : {}) }
  let label: string
  let description: string
  if (event) {
    const def = event.text.options[option.id]
    label = def?.label ?? option.id
    description = def ? def.description(event.amount, event.costs) : ''
  } else if (layoff) {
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
