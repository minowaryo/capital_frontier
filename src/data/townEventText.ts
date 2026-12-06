// Wording for town events (rules §16.6). Strings only: f1 edits this file; the report's shape is 74's.
import type { DistrictId, EventId, TownEventReport } from '../engine/types.ts'
import { EVENTS } from './rules.ts'
import { DISTRICTS } from './town.ts'

const cr = (n: number) => `${n.toLocaleString('ja-JP')}万Cr`
const signed = (d: number) => (d > 0 ? `+${d}` : `−${Math.abs(d)}`)

/** What the outcome did to the town, whoever owns the tiles. Outcomes that change nothing have no line. */
const TOWN_CHANGE: Partial<Record<EventId, Record<number, string>>> = {
  new_station: { 0: '町の外れの空き地が、新しい駅前になった。' },
  big_store: { 0: '駅前に人が集まり、商店街の人通りが減った。', 1: '商店街が一つにまとまり、人通りが少し戻った。' },
  lumistone: { 0: '工場の区画に、灯石を掘る人と買い付けの人が集まり始めた。' },
}

/** The town's change in one sentence, for 「この3年のあなた」; '' when the outcome changed nothing. */
export function townChangeLine(report: TownEventReport): string {
  return TOWN_CHANGE[report.eventId]?.[report.outcomeIndex] ?? ''
}

/** The outcome as the start of a sentence, for a tile's note: 「{lead}、空き地から駅前になった」. */
const LEAD: Partial<Record<EventId, Record<number, string>>> = {
  new_station: { 0: '新しい駅が開業し' },
  big_store: { 0: '駅前に大型店ができ', 1: '大型店の計画が撤回され' },
  lumistone: { 0: '灯石が見つかり' },
}

/** The outcome as a clause ending in the continuative form; '' when the outcome changed nothing. */
export function townEventLead(report: TownEventReport): string {
  return LEAD[report.eventId]?.[report.outcomeIndex] ?? ''
}

type MyTile = TownEventReport['myTiles'][number]

/** One clause per group of the player's tiles that moved the same way: same district before and after. */
function myTilesClauses(tiles: readonly MyTile[]): string[] {
  const groups = new Map<string, MyTile[]>()
  for (const t of tiles) {
    const key = `${t.districtBefore}>${t.districtAfter}`
    groups.set(key, [...(groups.get(key) ?? []), t])
  }
  return [...groups.values()].map((group) => {
    const before: DistrictId = group[0].districtBefore
    const after: DistrictId = group[0].districtAfter
    const count = group.length > 1 ? ` ${group.length} つ` : ''
    const subject = `あなたの${DISTRICTS[before].name}のマス${count}`
    const priceBefore = group.reduce((s, t) => s + t.priceBefore, 0)
    const priceAfter = group.reduce((s, t) => s + t.priceAfter, 0)
    const traffic = group.map((t) => t.trafficAfter - t.trafficBefore)
    const sameTraffic = traffic.every((d) => d === traffic[0]) ? traffic[0] : null

    const parts: string[] = []
    if (before !== after) parts.push(`${DISTRICTS[after].name}になり`)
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

/** The life log line for a town event: 「{結果}。{自分のマスへの効き}」 (rules §16.6). */
export function townEventLine(report: TownEventReport): string {
  const result = EVENTS[report.eventId].outcomes[report.outcomeIndex].text
  const clauses = myTilesClauses(report.myTiles)
  return clauses.length === 0 ? `${result}。` : `${result}。${clauses.join('。')}`
}
