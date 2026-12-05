import { useEffect, useState } from 'react'
import type { Change } from '../engine/changes.ts'
import { changeChips } from './changeText.ts'
import styles from './ui.module.css'

/** How long the popup stays (ms). Long enough to read 3–4 chips. */
const SHOW_MS = 4000

/**
 * 「ポン」: right after a choice or a purchase, what it changed pops up above the bottom bar
 * (backlog P3-6, playtest #3 「一つひとつの選択の結果がポンと分からない」). Time advances use the report instead.
 */
export function ChangeToast({ changes, id }: { changes: Change[]; id: number }) {
  const [hiddenId, setHiddenId] = useState<number | null>(null)
  useEffect(() => {
    const t = window.setTimeout(() => setHiddenId(id), SHOW_MS)
    return () => window.clearTimeout(t)
  }, [id])
  const chips = changeChips(changes)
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
