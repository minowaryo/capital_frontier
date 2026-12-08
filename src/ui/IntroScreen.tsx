import { LAND_TEXT } from '../data/landText.ts'
import { JOBS, NATIONS, ORIGINS, SKILL_IDS, SKILL_MAX, SKILLS } from '../data/rules.ts'
import { annualSalary, pendingEvents } from '../engine/game.ts'
import type { GameState, PartnerPreference } from '../engine/types.ts'
import { cr } from './format.ts'
import { historyEra } from './history.ts'
import { landScene } from './land.ts'
import { NewsList } from './NewsList.tsx'
import { Card, Meter, SceneImage } from './parts.tsx'
import styles from './ui.module.css'

interface Props {
  game: GameState
  onPreference: (preference: PartnerPreference) => void
  onStart: () => void
}

const PREFERENCES: { id: PartnerPreference; label: string }[] = [
  { id: 'men', label: '男性' },
  { id: 'women', label: '女性' },
  { id: 'any', label: 'こだわらない' },
]

/** Shows the drawn land, birth and nation before the life begins (rules §3, §21.1). Focus: the land and its day. */
export function IntroScreen({ game, onPreference, onStart }: Props) {
  const nationId = game.world.nationId
  const nation = NATIONS[nationId]
  const origin = ORIGINS[game.player.originId]
  const land = LAND_TEXT[game.player.land]
  const scene = landScene(game, historyEra(game).image)

  return (
    <>
      <main className={styles.page}>
        <header className={styles.brand}>
          <span className={styles.brandName}>CAPITAL FRONTIER</span>
          <p className={styles.lead}>生まれる環境は選べない。しかし、与えられた資本を何に投じ、どう生きるかは選べる。</p>
        </header>

        {/* Rules §21.1: the land comes first, with its day in three lines; the nation follows as the backdrop. */}
        <section className={`${styles.card} ${styles.hero}`}>
          <SceneImage src={scene.src} alt={scene.alt} fallbackClass={styles.sceneFallback} className={styles.sceneIntro} />
          <div className={styles.heroBody}>
            <span className={styles.eyebrow}>あなたが生まれた土地</span>
            <h1 className={styles.heroName}>{land.name}</h1>
            {land.day.map((line) => (
              <p key={line} className={styles.lead}>
                {line}
              </p>
            ))}
          </div>
        </section>

        <Card title="国の様子" aside={nation.name} image={{ src: `/images/nation-${nationId}.webp`, alt: `${nation.name}の情景` }}>
          <p className={styles.lead}>{nation.tagline}</p>
          <p className={styles.note}>{nation.description}</p>
        </Card>

        <div className={styles.grid2}>
          <Card title="生まれた家">
            <p className={styles.lead}>{origin.name}</p>
            <p className={styles.note}>{origin.description}</p>
            <div>
              <span className={styles.statLabel}>20歳の手元資金</span>
              <div className={styles.bigNumber}>{cr(game.player.cash)}</div>
            </div>
          </Card>
          <Card title="20歳のあなた" image={{ src: '/images/stage-20.webp', alt: '朝の駅のホームに立つ20歳の後ろ姿' }}>
            {SKILL_IDS.map((id) => (
              <div key={id} className={styles.profileRow}>
                <span className={styles.jobName}>{SKILLS[id].name}</span>
                <Meter value={game.player.skills[id]} max={SKILL_MAX} label={`${SKILLS[id].name} ${game.player.skills[id]}/${SKILL_MAX}`} />
                <span className="num">{game.player.skills[id]}</span>
                <span className={styles.muted}>{SKILLS[id].description}</span>
              </div>
            ))}
            <p className={styles.note}>
              最初の仕事は{JOBS.clerk.name}（年収 {cr(annualSalary(game, 'clerk'))}）。能力が4以上になれば専門職に転職できます。
            </p>
          </Card>
        </div>

        {/* Rules §19.1 (user decision B): who the meetings offer. Changing it keeps the nation and the birth. */}
        <Card title="出会う相手" aside="人生の途中で出会う人の性別">
          <div className={styles.choiceRow} role="radiogroup" aria-label="出会う相手">
            {PREFERENCES.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={game.player.partnerPreference === p.id}
                className={game.player.partnerPreference === p.id ? styles.choiceOn : styles.choice}
                onClick={() => onPreference(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </Card>

        <Card title="いま流れているニュース">
          <NewsList news={game.news} yearsLeft={Object.fromEntries(pendingEvents(game).map((p) => [p.eventId, p.yearsLeft]))} />
        </Card>

        <details className={`${styles.card} ${styles.howto}`}>
          <summary>遊び方</summary>
          <ul>
            <li>1ターン＝3年。20歳から80歳まで、20ターンの人生です。</li>
            <li>ターン中に株の売買・学習・転職をして、「3年進める」を押します。</li>
            <li>
              ニュースの<strong>前兆</strong>は、3〜6年後に結果が出ます。結果次第で株価が大きく動きます。読んで先回りしましょう。
            </li>
            <li>65歳で定年。以降は年金だけでは生活費が足りません。80歳時点の純資産で人生を振り返ります。</li>
          </ul>
        </details>
      </main>

      <footer className={styles.bottombar}>
        <div className={styles.bottombarInner}>
          <span className={styles.bottomNote}>
            {land.name}・{origin.name}に生まれた（{nation.name}）
          </span>
          <button type="button" className={styles.primary} onClick={onStart}>
            この人生を始める
          </button>
        </div>
      </footer>
    </>
  )
}
