import { DREAMS } from '../data/dreams.ts'
import { DREAM_RIVAL_NAME } from '../data/rival.ts'
import { dreamGates, rivalNear, rivalScore, type DreamGateState } from '../engine/game.ts'
import type { GameState } from '../engine/types.ts'
import { Badge, Card, type BadgeTone } from './parts.tsx'
import styles from './ui.module.css'

const GATE_BADGE: Record<DreamGateState, { tone: BadgeTone; label: string }> = {
  passed: { tone: 'up', label: '越えた' },
  current: { tone: 'accent', label: 'いまの関門' },
  missed: { tone: 'down', label: '届かず' },
  ahead: { tone: 'neutral', label: 'この先' },
}
const STOPPED_BADGE = { tone: 'neutral' as BadgeTone, label: '止まった' }

/** One line on where the dream stands, for the card's aside (rules §22.3). */
function dreamStatusLine(game: GameState): string {
  const dream = game.player.dream
  const passed = dream.gateAges.length
  if (passed === 3) return `かなえた（${dream.gateAges[2]}歳）`
  if (dream.missedAge !== null) return passed === 0 ? '最初の関門に届かなかった' : `${passed}つ目の関門まで`
  return `関門 ${passed}/3`
}

/** The rival's mark on gate `i`: who won it, a rumor that the rival is near, or where the rival stopped (rules §23.4). */
function rivalMark(game: GameState, i: number): { tone: BadgeTone; label: string } | null {
  const rival = game.dreamRival
  if (rival.first[i] === 'me') return { tone: 'up', label: `${DREAM_RIVAL_NAME}に勝った` }
  if (rival.first[i] === 'rival') return { tone: 'down', label: `${DREAM_RIVAL_NAME}が先（${rival.gateAges[i]}歳）` }
  if (rivalNear(game) === i) return { tone: 'omen', label: `${DREAM_RIVAL_NAME}が近いらしい` }
  if (rival.missedAge !== null && i === rival.gateAges.length) return { tone: 'neutral', label: `${DREAM_RIVAL_NAME}は止まった` }
  return null
}

/** 「幼なじみのマコトとの勝負 1勝0敗」, with how the rival's dream ended once it has (rules §23.4). */
function rivalLine(game: GameState): string {
  const rival = game.dreamRival
  const { won, lost } = rivalScore(game)
  const end =
    rival.gateAges.length === 3
      ? `。${DREAM_RIVAL_NAME}は夢をかなえた（${rival.gateAges[2]}歳）`
      : rival.missedAge !== null
        ? `。${DREAM_RIVAL_NAME}の夢は${rival.missedAge}歳で止まった`
        : ''
  return `幼なじみの${DREAM_RIVAL_NAME}との勝負 ${won}勝${lost}敗${end}`
}

/**
 * The life's dream and its three gates by age (rules §22.3). On the play screen it says what to aim at next and by
 * when; on the result screen how far the life got.
 */
export function DreamCard({ game }: { game: GameState }) {
  const def = DREAMS[game.player.dream.id]
  const stopped = game.player.dream.missedAge !== null
  return (
    <Card title={`夢：${def.name}`} aside={dreamStatusLine(game)}>
      <p className={styles.note}>{def.pitch}</p>
      <ul className={styles.reviewList}>
        {dreamGates(game).map((gate, i) => {
          // A passed gate shows the age it was passed; a missed one its deadline; gates after a miss are closed.
          const badge = gate.state === 'ahead' && stopped ? STOPPED_BADGE : GATE_BADGE[gate.state]
          const mark = rivalMark(game, i)
          return (
            <li key={gate.text} className={styles.reviewItem}>
              <span className={styles.logAge}>{gate.state === 'passed' ? `${gate.age}歳` : `${gate.deadline}歳まで`}</span>
              <span>
                <Badge tone={badge.tone}>{badge.label}</Badge> {gate.text}
                {mark ? (
                  <>
                    {' '}
                    <Badge tone={mark.tone}>{mark.label}</Badge>
                  </>
                ) : null}
              </span>
            </li>
          )
        })}
      </ul>
      <p className={styles.note}>{rivalLine(game)}</p>
    </Card>
  )
}
