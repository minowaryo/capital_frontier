import { useEffect, useRef } from 'react'
import { EVENTS } from '../data/rules.ts'
import { townChangeLineIn } from '../data/townEventText.ts'
import type { GameState, TurnReport } from '../engine/types.ts'
import { movedText } from './changeText.ts'
import { DialogHead } from './DecisionDialog.tsx'
import { townEventImage } from './lifeImages.ts'
import styles from './ui.module.css'

type TownEventReport = TurnReport['town']['events'][number]

/**
 * The year a town event comes to its end, it lands once as a big scene (P4-7 (3), user OK 2026-12-08):
 * no choice, only what changed and where the changed tiles glow.
 */
export function TownEventDialog({ game, events, onClose }: { game: GameState; events: TownEventReport[]; onClose: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  const [first] = events
  const image = townEventImage(first.eventId, first.outcomeIndex)
  const lit = events.some((e) => e.changedTiles.length > 0 || e.myTiles.length > 0)
  return (
    <div className={styles.backdrop}>
      <div className={`${styles.dialog} ${styles.dialogWide}`} role="dialog" aria-modal="true" aria-labelledby="decision-title">
        <DialogHead image={image} eyebrow={`${game.age}歳・町の出来事`} title={EVENTS[first.eventId].outcomes[first.outcomeIndex].text} />
        {events.map((e, i) => (
          <div key={e.eventId}>
            {i > 0 ? <p className={styles.dialogTitleSmall}>{EVENTS[e.eventId].outcomes[e.outcomeIndex].text}</p> : null}
            {townChangeLineIn(game.player.land)(e) ? <p className={styles.note}>{townChangeLineIn(game.player.land)(e)}</p> : null}
            {e.myTiles.map((t) => (
              <p key={t.tileId} className={styles.townMoved}>
                {movedText(e, t, game)}
              </p>
            ))}
          </div>
        ))}
        {lit ? <p className={styles.muted}>変わったマスは「町」のタブで光っている。</p> : null}
        <button ref={ref} type="button" className={styles.primary} onClick={onClose}>
          閉じる
        </button>
      </div>
    </div>
  )
}
