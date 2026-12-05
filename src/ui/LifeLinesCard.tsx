import { YEARS_PER_TURN } from '../data/rules.ts'
import type { GameState } from '../engine/types.ts'
import { cr } from './format.ts'
import { lifeLines, marks } from './lifeLines.ts'
import { Card } from './parts.tsx'
import styles from './ui.module.css'

/**
 * 「人生の線」 on the result screen (rules §15.12): choices that called later events, drawn as lines
 * of dots with ages; then the marks this life left, and the luck record (possessions spec §6).
 */
export function LifeLinesCard({ game }: { game: GameState }) {
  const lines = lifeLines(game)
  const raised = marks(game)
  const { luck } = game.player
  return (
    <Card title="人生の線" aside="選んだことが、後の出来事を呼んだ">
      {lines.length === 0 ? (
        <p className={styles.muted}>
          この人生では、選んだことが後の出来事を呼ぶことはなかった。師に学ぶ、店を営む、一つの土地に長く住む…と、後で声がかかることがある。
        </p>
      ) : (
        <ol className={styles.lineList}>
          {lines.map((line) => (
            <li key={line.map((d) => d.key).join('>')} className={styles.line}>
              {line.map((dot, i) => (
                <span key={dot.key} className={styles.lineStep}>
                  {i > 0 ? (
                    <span className={styles.lineArrow} aria-hidden="true">
                      →
                    </span>
                  ) : null}
                  <span className={styles.lineDot}>
                    <span className={styles.logAge}>{dot.age}歳</span>
                    <strong>{dot.title}</strong>
                    {dot.choice ? <span className={styles.jobReq}>{dot.choice}</span> : null}
                  </span>
                </span>
              ))}
            </li>
          ))}
        </ol>
      )}

      {raised.length > 0 ? (
        <>
          <h3 className={styles.subTitle}>この人生に残った印</h3>
          <p className={styles.chips}>
            {raised.map((m) => (
              <span key={m.id} className={styles.markChip}>
                {m.age}歳 {m.name}
              </span>
            ))}
          </p>
        </>
      ) : null}

      {luck.lotteryStaked > 0 || luck.invested > 0 ? (
        <>
          <h3 className={styles.subTitle}>運の記録</h3>
          {luck.lotteryStaked > 0 ? (
            <p className={styles.note}>
              宝くじ：{cr(luck.lotteryStaked)} 買って、{luck.lotteryWon > 0 ? `${cr(luck.lotteryWon)} 当たった` : '当たらなかった'}。
            </p>
          ) : null}
          {luck.invested > 0 ? (
            <p className={styles.note}>
              出資：{cr(luck.invested)} 出して、{luck.investReturned > 0 ? `${cr(luck.investReturned)} 戻った` : '何も戻らなかった'}。
            </p>
          ) : null}
        </>
      ) : null}

      <h3 className={styles.subTitle}>健康の記録</h3>
      <p className={styles.note}>{healthText(game)}</p>
    </Card>
  )
}

/** 「運動を18年続け、健診を4回受けた。病気で入院したのは1回、けがは0回。」 (Fable review F-6). */
function healthText(game: GameState): string {
  const h = game.player.health
  const habits = [
    h.exerciseTurns > 0 ? `運動を${h.exerciseTurns * YEARS_PER_TURN}年続け` : '運動の習慣はなく',
    h.checkups > 0 ? `健診を${h.checkups}回受けた` : '健診は受けなかった',
  ].join('、')
  return `${habits}。病気で入院したのは${h.illnesses}回、けがは${h.accidents}回。`
}
