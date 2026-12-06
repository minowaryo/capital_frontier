import { useEffect, useState } from 'react'
import type { ChangeChip } from './changeText.ts'
import styles from './ui.module.css'

/** How long the popup stays (ms). Long enough to read 3–4 chips. */
const SHOW_MS = 4000

/**
 * 「ポン」: right after a choice or a purchase, what it changed pops up (backlog P3-6, playtest #3
 * 「一つひとつの選択の結果がポンと分からない」). Time advances use the report instead.
 * It never stands in the way: the next touch or key anywhere puts it away (town review: it hid the buy button).
 */
export function ChangeToast({ chips, id }: { chips: ChangeChip[]; id: number }) {
  const [hiddenId, setHiddenId] = useState<number | null>(null)
  useEffect(() => {
    const hide = () => setHiddenId(id)
    const t = window.setTimeout(hide, SHOW_MS)
    window.addEventListener('pointerdown', hide)
    window.addEventListener('keydown', hide)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('pointerdown', hide)
      window.removeEventListener('keydown', hide)
    }
  }, [id])
  if (chips.length === 0 || hiddenId === id) return null
  return (
    <div key={id} className={styles.changeToast} role="status" aria-live="polite">
      <span className={styles.changeHead}>この選択で</span>
      {chips.map((c, i) => (
        <span key={i} className={`${styles.changeChip} ${c.tone === 'up' ? styles.changeUp : c.tone === 'down' ? styles.changeDown : ''}`}>
          {c.tone === 'up' ? '▲ ' : c.tone === 'down' ? '▼ ' : ''}
          {c.text}
        </span>
      ))}
    </div>
  )
}
