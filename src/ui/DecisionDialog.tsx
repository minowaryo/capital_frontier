import { useEffect, useRef } from 'react'
import { LIFE_EVENT_TEXT } from '../data/lifeEventText.ts'
import { LINK_BODY_TEXT } from '../data/linkText.ts'
import { JOBS, LAYOFF_OPTIONS, OFFER_OPTIONS, RANKS } from '../data/rules.ts'
import { PEOPLE } from '../data/people.ts'
import { annualSalary, personAge, salaryAt } from '../engine/game.ts'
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
  // A meeting shows the people's faces instead of a scene, so the three fit on one screen.
  const meeting = decision.options.some((o) => o.personId)
  const image = meeting ? null : decisionImage(decision.kind, decision.eventId)
  return (
    <div className={styles.backdrop}>
      <div ref={ref} className={`${styles.dialog} ${image ? styles.dialogWide : ''}`} role="dialog" aria-modal="true" aria-labelledby="decision-title">
        {/* With a picture, the event lands as a big scene with its title on it (P4-7 「バーン」). */}
        <DialogHead
          image={image}
          eyebrow={`${game.age}歳・${text ? '人生の出来事' : '人生の選択'}`}
          title={text ? text.title : layoff ? `${lost}の職を失った` : '引き抜きの誘いが来た'}
        />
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
        {meeting ? (
          <div className={styles.personCards}>
            {decision.options
              .filter((o) => o.personId)
              .map((o) => (
                <PersonCard key={o.personId} game={game} option={o} dispatch={dispatch} />
              ))}
          </div>
        ) : null}
        <div className={styles.optionList}>
          {decision.options.filter((o) => !o.personId).map((option) => (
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

/** Shown age differs from the picture by this much or more: leave the number out (f1 review, option a). */
const AGE_GAP_HIDDEN = 10

/**
 * One person of a meeting (rules §19.2): face, name, age, work and what they value. The partner type is
 * never shown before choosing; the values line stands in for it.
 */
function PersonCard({ game, option, dispatch }: { game: GameState; option: DecisionOption; dispatch: (action: Action) => void }) {
  const id = option.personId!
  const person = PEOPLE[id]
  const age = personAge(game, id)
  const showAge = Math.abs(age - person.age) < AGE_GAP_HIDDEN
  return (
    <div className={styles.personCard}>
      <SceneImage src={`/images/${person.image}.webp`} alt={`${person.name}（${person.job}）`} fallbackClass={styles.sceneFallback} className={styles.personFace} />
      <div className={styles.personBody}>
        <span className={styles.jobName}>
          {person.name}
          {showAge ? `（${age}）` : ''}
        </span>
        <span className={styles.jobReq}>{person.job}</span>
        <span className={styles.personValues}>{person.values}</span>
      </div>
      <ActButton
        game={game}
        action={{ type: 'RESOLVE_DECISION', optionId: option.id, personId: id }}
        dispatch={dispatch}
        variant="primary"
        showReason={!option.available}
      >
        交際する
      </ActButton>
    </div>
  )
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

/**
 * The top of an event dialog: a big picture with the eyebrow and title laid over it, or the plain heading
 * when there is no picture. The title keeps id="decision-title" for the dialog's label.
 */
export function DialogHead({ image, eyebrow, title }: { image: { src: string; alt: string } | null; eyebrow: string; title: string }) {
  if (!image) {
    return (
      <>
        <span className={styles.eyebrow}>{eyebrow}</span>
        <h2 id="decision-title" className={styles.dialogTitle}>
          {title}
        </h2>
      </>
    )
  }
  return (
    <div className={styles.dialogHero}>
      <SceneImage src={image.src} alt={image.alt} fallbackClass={styles.sceneFallback} className={styles.dialogHeroImage} />
      <div className={styles.dialogHeroText}>
        <span className={styles.dialogHeroEyebrow}>{eyebrow}</span>
        <h2 id="decision-title" className={styles.dialogHeroTitle}>
          {title}
        </h2>
      </div>
    </div>
  )
}
