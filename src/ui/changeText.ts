import { FLAG_TEXT } from '../data/linkText.ts'
import { SHOPS } from '../data/possessions.ts'
import { EVENTS, INDUSTRIES, JOBS, MILESTONES, SKILLS } from '../data/rules.ts'
import { landEventWords } from '../data/landText.ts'
import { townEventLead } from '../data/townEventText.ts'
import type { Change, PillarChange, TownChange } from '../engine/changes.ts'
import type { GameState, ModifierTarget } from '../engine/types.ts'
import { cr, signedCr } from './format.ts'
import { districtName, placementNoun, stakeWords } from './land.ts'
import { PILLAR_NAME } from './pillarText.ts'

/** One chip of the 「ポン」 popup: the words, and whether it is good, bad or neither for the player. */
export interface ChangeChip {
  text: string
  tone: 'up' | 'down' | 'flat'
}

const TARGET: Record<ModifierTarget, string> = { work: '仕事の稼ぎ', study: '学習の経験', side: '副業の稼ぎ', partner: '相手の収入' }
const PARTNER: Record<'dating' | 'living', string> = { dating: '交際中', living: '一緒に暮らす' }

const tone = (d: number): ChangeChip['tone'] => (d > 0 ? 'up' : d < 0 ? 'down' : 'flat')
const signed = (d: number) => (d > 0 ? `+${d}` : `−${Math.abs(d)}`)

/** What a choice changed, in the player's words (backlog P3-6). Order follows `stateChanges`. */
export function changeChips(changes: Change[], game?: GameState): ChangeChip[] {
  return changes.map((c) => chipOf(c, game)).filter((c) => c.text !== '')
}

function chipOf(c: Change, game?: GameState): ChangeChip {
  switch (c.kind) {
    case 'cash':
      return { text: `現金 ${signedCr(c.delta)}`, tone: tone(c.delta) }
    case 'skill':
      return { text: `${SKILLS[c.skill].name} ${signed(c.delta)}`, tone: tone(c.delta) }
    case 'network':
      return { text: `人脈 ${signed(c.delta)}`, tone: tone(c.delta) }
    case 'careerPoints':
      return { text: `昇進の経験 ${signed(c.delta)}`, tone: tone(c.delta) }
    case 'job':
      return { text: `${JOBS[c.from].name} → ${JOBS[c.to].name}`, tone: 'flat' }
    case 'holding':
      return game
        ? { text: `${placementNoun(game, c.industryId)} ${signed(c.delta)}${stakeWords(game).unit}`, tone: 'flat' }
        : { text: `${INDUSTRIES[c.industryId].name}株 ${signed(c.delta)}株`, tone: 'flat' }
    case 'home':
      // The home is now a tile lived in (rules §16.4): told by the town chips instead.
      return { text: '', tone: 'flat' }
    case 'shop':
      return { text: c.to ? `${SHOPS[c.to].name}を開いた` : `${c.from ? SHOPS[c.from].name : '店'}を閉めた`, tone: 'flat' }
    case 'partner':
      return { text: c.to ? `パートナー：${PARTNER[c.to]}` : 'パートナーと別れた', tone: c.to ? 'up' : 'down' }
    case 'modifier':
      return {
        text: `${TARGET[c.target]} ×${c.multiplier}（${c.turns * 3}年）`,
        tone: c.multiplier > 1 ? 'up' : c.multiplier < 1 ? 'down' : 'flat',
      }
    case 'flag':
      return { text: `印：${FLAG_TEXT[c.flag].name}`, tone: 'up' }
    case 'milestone':
      return { text: `達成：${MILESTONES[c.id].name}`, tone: 'up' }
  }
}

/** 「住宅地」: tiles are named by district only; which tile is shown by highlighting it on the grid (rules §16.6). */
export function tileName(tileId: number, game: GameState): string {
  return districtName(game, game.world.town.layout[tileId])
}

type Use = 'none' | 'live' | 'rent' | 'shop'

/** 「住宅地に住み始めた」「住宅地を貸すのをやめた」: what a change of use did, in a verb. */
function useText(name: string, from: Use, to: Use): string {
  if (to === 'live') return `${name}に住み始めた`
  if (to === 'rent') return `${name}を貸し始めた`
  if (to === 'shop') return `${name}で店を開いた`
  if (from === 'shop') return `${name}の店を閉めた`
  return from === 'rent' ? `${name}を貸すのをやめた` : `${name}に住むのをやめた`
}

/** Town changes of a single action (rules §16): bought, sold, put to another use, repaired. */
export function townChips(changes: TownChange[], game: GameState): ChangeChip[] {
  return changes.map((c): ChangeChip => {
    const name = tileName(c.tileId, game)
    if (c.kind === 'tileDamage') return { text: c.delta < 0 ? `${name}を直した（傷み ${signed(c.delta)}）` : `${name} 傷み ${signed(c.delta)}`, tone: c.delta < 0 ? 'up' : 'down' }
    if (c.from === null) return { text: `${name}を買った`, tone: 'flat' }
    if (c.to === null) return { text: `${name}を売った`, tone: 'flat' }
    return { text: useText(name, c.from, c.to), tone: 'flat' }
  })
}

/** 「健康 +5」: the pillars a single action moved (rules §17), first in the pop-up. */
export function pillarChips(changes: PillarChange[]): ChangeChip[] {
  return changes.map((c) => ({ text: `${PILLAR_NAME[c.pillar]} ${signed(c.delta)}`, tone: tone(c.delta) }))
}

type TownEventReport = NonNullable<GameState['lastReport']>['town']['events'][number]

/**
 * One tile's change in running prose (f1): 「新しい駅が開業し、空き地から駅前になった。値段 A → B、人通り a → b」,
 * or 「灯石が見つかり、値段が A → B、人通りが a → b に」 when the district stays.
 */
export function movedText(e: TownEventReport, t: TownEventReport['myTiles'][number], game: GameState): string {
  const land = game.player.land
  const result = landEventWords(land, e.eventId)?.outcomes[e.outcomeIndex]?.text ?? EVENTS[e.eventId].outcomes[e.outcomeIndex].text
  const lead = townEventLead(e, land) || `${result}ことで`
  const district = t.districtBefore !== t.districtAfter
  const price = t.priceBefore !== t.priceAfter ? `値段${district ? ' ' : 'が '}${cr(t.priceBefore)} → ${cr(t.priceAfter)}` : null
  const traffic = t.trafficBefore !== t.trafficAfter ? `人通り${district ? ' ' : 'が '}${t.trafficBefore} → ${t.trafficAfter}` : null
  const rest = [price, traffic].filter((x) => x !== null).join('、')
  if (district) return `${lead}、${districtName(game, t.districtBefore)}から${districtName(game, t.districtAfter)}になった。${rest}`
  return rest ? `${lead}、${rest}に` : lead
}
