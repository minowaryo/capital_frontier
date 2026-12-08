// Wording for town events (rules §16.6, §21.3). Strings only: f1 edits this file; the report's shape is 74's.
// Every line takes the land the player lives in (default: the town), so districts read 「港」「湯の町」 by the sea
// and in the valley.
import type { EventId, LandId, TownEventReport } from '../engine/types.ts'
import { LAND_TEXT, landEventWords } from './landText.ts'
import { EVENTS } from './rules.ts'

const cr = (n: number) => `${n.toLocaleString('ja-JP')}万Cr`
const signed = (d: number) => (d > 0 ? `+${d}` : `−${Math.abs(d)}`)

type ByOutcome = Partial<Record<EventId, Record<number, string>>>

/** What the outcome did to the town, whoever owns the tiles. Outcomes that change nothing have no line. */
const TOWN_CHANGE: Record<LandId, ByOutcome> = {
  town: {
    new_station: { 0: '町の外れの空き地が、新しい駅前になった。' },
    big_store: { 0: '駅前に人が集まり、商店街の人通りが減った。', 1: '商店街が一つにまとまり、人通りが少し戻った。' },
    lumistone: { 0: '工場の区画に、灯石を掘る人と買い付けの人が集まり始めた。' },
  },
  sea: {
    new_route: { 0: '外れの砂浜が、新しい航路の港になった。' },
    storm: { 0: '嵐で、海側の家や蔵が傷んだ。' },
    big_store: { 0: '港に荷と人が集まり、魚市場の人通りが減った。', 1: '魚市場が一つにまとまり、人通りが少し戻った。' },
  },
  valley: {
    new_spring: { 0: '岩場に新しい湯が湧き、湯の町が広がった。' },
    big_store: { 0: '湯の町に客が集まり、石工の通りの人通りが減った。', 1: '石工の通りが一つにまとまり、人通りが少し戻った。' },
    lumistone: { 0: '坑道に、灯石を掘る人と買い付けの人が押し寄せた。' },
  },
}

/**
 * The town's change in one sentence, for 「この3年のあなた」; '' when the outcome changed nothing.
 * Curried by land so it maps over the reports: `events.map(townChangeLineIn(game.player.land))`.
 */
export function townChangeLineIn(land: LandId): (report: TownEventReport) => string {
  return (report) => TOWN_CHANGE[land][report.eventId]?.[report.outcomeIndex] ?? ''
}

/** The town's change in the town's words (the land a life is born in by default). */
export const townChangeLine = townChangeLineIn('town')

/** The outcome as the start of a sentence, for a tile's note: 「{lead}、空き地から駅前になった」. */
const LEAD: Record<LandId, ByOutcome> = {
  town: {
    new_station: { 0: '新しい駅が開業し' },
    big_store: { 0: '駅前に大型店ができ', 1: '大型店の計画が撤回され' },
    lumistone: { 0: '灯石が見つかり' },
  },
  sea: {
    new_route: { 0: '新しい航路が開き' },
    storm: { 0: '嵐が浜を襲い' },
    big_store: { 0: '港に大きな船会社の倉庫ができ', 1: '倉庫の計画が取りやめになり' },
  },
  valley: {
    new_spring: { 0: '新しい湯が湧き' },
    big_store: { 0: '湯の町に大きな湯治の宿ができ', 1: '大きな宿の計画が取りやめになり' },
    lumistone: { 0: '灯石が見つかり' },
  },
}

/** The outcome as a clause ending in the continuative form; '' when the outcome changed nothing. */
export function townEventLead(report: TownEventReport, land: LandId = 'town'): string {
  return LEAD[land][report.eventId]?.[report.outcomeIndex] ?? ''
}

type MyTile = TownEventReport['myTiles'][number]

/** One clause per group of the player's tiles that moved the same way: same district before and after. */
function myTilesClauses(tiles: readonly MyTile[], land: LandId): string[] {
  const name = LAND_TEXT[land].districts
  const groups = new Map<string, MyTile[]>()
  for (const t of tiles) {
    const key = `${t.districtBefore}>${t.districtAfter}`
    groups.set(key, [...(groups.get(key) ?? []), t])
  }
  return [...groups.values()].map((group) => {
    const before = group[0].districtBefore
    const after = group[0].districtAfter
    const count = group.length > 1 ? ` ${group.length} つ` : ''
    const subject = `あなたの${name[before]}のマス${count}`
    const priceBefore = group.reduce((s, t) => s + t.priceBefore, 0)
    const priceAfter = group.reduce((s, t) => s + t.priceAfter, 0)
    const traffic = group.map((t) => t.trafficAfter - t.trafficBefore)
    const sameTraffic = traffic.every((d) => d === traffic[0]) ? traffic[0] : null

    const parts: string[] = []
    if (before !== after) parts.push(`${name[after]}になり`)
    if (priceAfter !== priceBefore) parts.push(`値段が ${cr(priceBefore)} から ${cr(priceAfter)} に`)
    if (traffic.some((d) => d !== 0)) {
      const up = traffic.reduce((s, d) => s + d, 0) > 0
      const word = parts.length > 0 ? (up ? '人通りも増えた' : '人通りは減った') : up ? '人通りが増えた' : '人通りが減った'
      parts.push(sameTraffic !== null && sameTraffic !== 0 ? `${word}（${signed(sameTraffic)}）` : word)
    }
    // 「駅前になり、値段が…に」: a clause that ends on 「なり」 or 「に」 reads as finished in the life log.
    return `${subject}は${parts.join('、')}`
  })
}

/** The life log line for a town event: 「{結果}。{自分のマスへの効き}」 (rules §16.6), in the land's words. */
export function townEventLine(report: TownEventReport, land: LandId = 'town'): string {
  const result =
    landEventWords(land, report.eventId)?.outcomes[report.outcomeIndex]?.text ?? EVENTS[report.eventId].outcomes[report.outcomeIndex].text
  const clauses = myTilesClauses(report.myTiles, land)
  return clauses.length === 0 ? `${result}。` : `${result}。${clauses.join('。')}`
}
