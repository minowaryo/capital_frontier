// Shared UI parts. Catalogue and rules: docs/design/ui-guidelines.md §4.
import { useState, type ReactNode } from 'react'
import { applyAction } from '../engine/game.ts'
import type { Action, ErrorCode, GameState } from '../engine/types.ts'
import styles from './ui.module.css'

/** Card: one block of information with an optional heading and right-side note. */
export function Card({
  title,
  aside,
  children,
  className = '',
  image,
}: {
  title?: ReactNode
  aside?: ReactNode
  children: ReactNode
  className?: string
  /** Optional picture across the top of the card (ui-guidelines §6). */
  image?: { src: string; alt: string } | null
}) {
  return (
    <section className={`${styles.card} ${className}`}>
      {image ? <SceneImage src={image.src} alt={image.alt} fallbackClass={styles.sceneFallback} className={styles.cardImage} /> : null}
      {title ? (
        <header className={styles.cardHead}>
          <h2 className={styles.cardTitle}>{title}</h2>
          {aside ? <span className={styles.cardAside}>{aside}</span> : null}
        </header>
      ) : null}
      {children}
    </section>
  )
}

/** Stat: small label above a value. `main` makes it the screen's focal number. */
export function Stat({
  label,
  children,
  main = false,
  className = '',
}: {
  label: string
  children: ReactNode
  main?: boolean
  className?: string
}) {
  return (
    <div className={`${styles.stat} ${className}`}>
      <span className={styles.statLabel}>{label}</span>
      <span className={main ? styles.statMain : styles.statValue}>{children}</span>
    </div>
  )
}

/** Delta: a signed change with both colour and symbol (never colour alone). */
export function Delta({ value, text }: { value: number; text: string }) {
  const kind = value > 0 ? 'up' : value < 0 ? 'down' : 'flat'
  const mark = value > 0 ? '▲' : value < 0 ? '▼' : '―'
  return (
    <span className={`${styles.delta} ${styles[kind]}`}>
      <span aria-hidden="true">{mark}</span>
      {text}
    </span>
  )
}

export type BadgeTone = 'omen' | 'result' | 'up' | 'down' | 'neutral' | 'accent'

/** Badge: short label for a kind or state. */
export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return <span className={`${styles.badge} ${styles[`badge_${tone}`]}`}>{children}</span>
}

/** Meter: segmented bar for small integer scales (skills 0-10, turns 1-20). */
export function Meter({ value, max, label, pending = 0 }: { value: number; max: number; label: string; pending?: number }) {
  return (
    <span className={styles.meter} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={`${styles.seg} ${i < value ? styles.segOn : i < value + pending ? styles.segPending : ''}`}
        />
      ))}
    </span>
  )
}

/** Short reasons shown under disabled buttons; the full engine message goes to the tooltip. */
const SHORT_REASON: Partial<Record<ErrorCode, string>> = {
  INSUFFICIENT_CASH: '現金不足',
  JOB_REQUIREMENT_NOT_MET: '条件未達',
  ALREADY_CHANGED_JOB: '今ターンは済み',
  RETIRED: '定年後',
  DECISION_PENDING: '選択待ち',
  DEPRECATED: '受付終了',
  OPTION_UNAVAILABLE: '条件未達',
  RETRAINING: '学び直し中',
  SIDE_LOCKED: '技術3から',
  SHOP_LOCKED: '店がない',
  NOT_SELLABLE: '売れない',
  ALREADY_BOUGHT: '今ターンは済み',
  ALREADY_DONE: '今ターンは済み',
  ACTION_UNAVAILABLE: '今はできない',
  HOME_OWNED: '持ち家あり',
  SAME_REGION: '今の地域',
}

/** 「現金不足・あと2,151万Cr」: how far off the goal is gives a reason to save (Fable review of the town). */
function shortReason(code: ErrorCode, message: string): string {
  const short = SHORT_REASON[code] ?? message
  const left = code === 'INSUFFICIENT_CASH' ? /あと[^）)]+/.exec(message) : null
  return left ? `${short}・${left[0]}` : short
}

/**
 * ActButton: a button for one engine action. It asks the engine whether the action would
 * be accepted (applyAction is pure), disables itself when not, and says why.
 */
export function ActButton({
  game,
  action,
  dispatch,
  children,
  variant = 'secondary',
  showReason = false,
}: {
  game: GameState
  action: Action
  dispatch: (action: Action) => void
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost'
  showReason?: boolean
}) {
  const result = applyAction(game, action)
  const reason = result.ok ? null : result.error.message
  const short = result.ok ? null : shortReason(result.error.code, result.error.message)
  return (
    <span className={styles.actWrap}>
      <button
        type="button"
        className={styles[variant]}
        disabled={!result.ok}
        title={reason ?? undefined}
        onClick={() => dispatch(action)}
      >
        {children}
      </button>
      {showReason && short ? <span className={styles.reason}>{short}</span> : null}
    </span>
  )
}

/** Scene image with a token-coloured fallback, so screens work before images exist. */
export function SceneImage({
  src,
  alt,
  fallbackClass,
  className = '',
}: {
  src: string
  alt: string
  fallbackClass: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  if (failed) return <div className={`${styles.scene} ${styles.sceneFallback} ${fallbackClass} ${className}`} role="img" aria-label={alt} />
  return <img className={`${styles.scene} ${className}`} src={src} alt={alt} onError={() => setFailed(true)} />
}

/**
 * Small omen-field picture at the start of an omen row (ui-guidelines §6). The omen text carries the
 * meaning; the alt names the field. Missing pictures leave a blank tile of the same size.
 */
export function OmenThumb({ image }: { image: { src: string; alt: string } | null }) {
  const [failed, setFailed] = useState(false)
  // No picture, no frame (f1 review): the row then lays out like any other news row.
  if (!image) return null
  if (failed) return <span className={styles.thumb} aria-hidden="true" />
  return <img className={styles.thumb} src={image.src} alt={image.alt} loading="lazy" onError={() => setFailed(true)} />
}
