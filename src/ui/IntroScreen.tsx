import { JOBS, NATIONS, ORIGINS, SKILL_IDS, SKILLS } from '../data/rules.ts'
import { annualSalary } from '../engine/game.ts'
import type { GameState } from '../engine/types.ts'
import { cr } from './format.ts'
import { NewsList } from './NewsList.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  onStart: () => void
  onReroll: () => void
}

/** Shows the drawn nation and birth before the life begins (rules §3). */
export function IntroScreen({ game, onStart, onReroll }: Props) {
  const nation = NATIONS[game.world.nationId]
  const origin = ORIGINS[game.player.originId]

  return (
    <section className={styles.screen}>
      <header>
        <h1 className={styles.title}>CAPITAL FRONTIER</h1>
        <p className={styles.subtitle}>生まれる環境は選べない。しかし、与えられた資本を何に投じ、どう生きるかは選べる。</p>
      </header>

      <div className={styles.grid2}>
        <div className={styles.panel}>
          <h2>生まれた国：{nation.name}</h2>
          <p>
            <strong>{nation.tagline}</strong>
          </p>
          <p>{nation.description}</p>
        </div>
        <div className={styles.panel}>
          <h2>生まれた家：{origin.name}</h2>
          <p>{origin.description}</p>
          <p>
            手元資金：<strong>{cr(game.player.cash)}</strong>
          </p>
        </div>
      </div>

      <div className={styles.panel}>
        <h2>20歳のあなた</h2>
        <table className={styles.table}>
          <tbody>
            {SKILL_IDS.map((id) => (
              <tr key={id}>
                <th>{SKILLS[id].name}</th>
                <td className="num">{game.player.skills[id]} / 10</td>
                <td className={styles.muted}>{SKILLS[id].description}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.small}>
          最初の仕事は{JOBS.clerk.name}（年収 {cr(annualSalary(game, 'clerk'))}）。能力が4以上になれば専門職に転職できます。
        </p>
      </div>

      <div className={styles.panel}>
        <h2>いま流れているニュース</h2>
        <NewsList news={game.news} />
      </div>

      <div className={styles.panel}>
        <h2>遊び方</h2>
        <ul className={styles.small}>
          <li>1ターン＝3年。20歳から80歳まで、20ターンの人生です。</li>
          <li>ターン中に株の売買・学習・転職をして、「3年進める」を押します。</li>
          <li>
            ニュースの<strong>前兆</strong>は、3〜6年後に結果が出ます。結果次第で株価が大きく動きます。読んで先回りしましょう。
          </li>
          <li>65歳で定年。以降は年金だけでは生活費が足りません。80歳時点の純資産で人生を振り返ります。</li>
        </ul>
      </div>

      <div className={styles.advanceRow}>
        <button type="button" onClick={onReroll}>
          別の世界に生まれ直す
        </button>
        <button type="button" className={styles.primary} onClick={onStart}>
          この人生を始める
        </button>
      </div>
    </section>
  )
}
