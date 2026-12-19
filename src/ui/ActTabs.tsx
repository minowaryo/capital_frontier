import { PEOPLE } from '../data/people.ts'
import { useState, type ReactNode } from 'react'
import { SHOPS } from '../data/possessions.ts'
import { INDUSTRY_IDS } from '../data/rules.ts'
import type { Action, GameState } from '../engine/types.ts'
import { AssetsPanel } from './AssetsPanel.tsx'
import { CareerPanel } from './CareerPanel.tsx'
import { LifeActionsPanel } from './LifeActionsPanel.tsx'
import { MarketPanel } from './MarketPanel.tsx'
import { PlanCard } from './PlanCard.tsx'
import { stakeWords } from './land.ts'
import { regionName } from './regions.ts'
import { TownPanel } from './TownPanel.tsx'
import styles from './ui.module.css'

type TabId = 'town' | 'market' | 'assets' | 'life' | 'time'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

/**
 * The acting column as four tabs (Fable review F-1): shares were the only thing on the first screen,
 * so possessions and life actions get the same weight as the market. Each tab shows a one-line state.
 */
export function ActTabs({ game, dispatch }: Props) {
  const [tab, setTab] = useState<TabId>('town')
  const p = game.player
  const held = INDUSTRY_IDS.filter((id) => p.holdings[id] > 0).length
  const owned = [p.shops.length === 1 ? SHOPS[p.shops[0].shopId].name : p.shops.length > 1 ? `店${p.shops.length}軒` : '', p.pcTurnsLeft > 0 ? 'PC' : ''].filter(Boolean)
  // Town, people and life first; shares are only where the money is kept (user, before playtest #4).
  const tabs: { id: TabId; label: string; state: string }[] = [
    { id: 'town', label: '町', state: `マス ${p.tiles.length}` },
    {
      id: 'life',
      label: '人生の行動',
      state: `${regionName(p.region)}${p.partner ? `・${PEOPLE[p.partner.personId].name}と${p.partner.status === 'living' ? '同居' : '交際中'}` : ''}`,
    },
    { id: 'time', label: '時間と仕事', state: `仕事${p.plan.work}・学習${p.plan.study}` },
    { id: 'assets', label: '持ちもの', state: owned.length > 0 ? owned.join('・') : '店・PC・宝くじ' },
    { id: 'market', label: '蓄え', state: p.portfolio ? `${stakeWords(game).word}${100 - p.portfolio.cash}%` : held > 0 ? `${held}${game.player.land === 'town' ? '業種' : 'つ'}を保有` : '方針なし' },
  ]

  let panel: ReactNode
  switch (tab) {
    case 'town':
      panel = <TownPanel game={game} dispatch={dispatch} />
      break
    case 'market':
      panel = <MarketPanel game={game} dispatch={dispatch} />
      break
    case 'assets':
      panel = <AssetsPanel game={game} dispatch={dispatch} />
      break
    case 'life':
      panel = <LifeActionsPanel game={game} dispatch={dispatch} />
      break
    case 'time':
      panel = (
        <>
          <PlanCard game={game} dispatch={dispatch} />
          <CareerPanel game={game} dispatch={dispatch} />
        </>
      )
      break
  }

  return (
    <>
      <div className={styles.actTabs} role="tablist" aria-label="この3年にすること">
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls="act-panel"
            className={tab === t.id ? styles.actTabOn : styles.actTab}
            onClick={() => setTab(t.id)}
          >
            <span className={styles.actTabLabel}>{t.label}</span>
            <span className={styles.actTabState}>{t.state}</span>
          </button>
        ))}
      </div>
      <div id="act-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className={styles.actPanel}>
        {panel}
      </div>
    </>
  )
}
