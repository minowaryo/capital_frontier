import { LAND_TEXT } from '../data/landText.ts'
import { districtName } from './land.ts'
import { SHOPS } from '../data/possessions.ts'
import { ECONOMY, EVENTS, SHIFTS, TRENDS } from '../data/rules.ts'
import { currentEras } from '../engine/game.ts'
import type { EconomyState, EventId, GameState, ShiftId, ShopId, ShopReport, TrendId, DistrictId } from '../engine/types.ts'

/** One line per shop kind (shops-and-ownables-catalog §4.3「ひとことで」). */
export const SHOP_PITCH: Record<ShopId, string> = {
  diner: '評判を育てる標準の店。対人を育てた人向き',
  grocery: '能力が低くても黒字。伸びしろは小さいが、不況でも落ちない',
  online_shop: '安く始められる。評判が速く上がり、速く落ちる。技術を育てた人向き',
  classroom: '能力がほぼそのまま売上になる。4時間かけないと評判が育たない',
  inn: '元手の大きな賭け。観光で大きく伸び、感染症で深く沈む',
  home_service: '建設とエネルギーの時代で動く。消費とは別の波',
  food_truck: 'いちばん安く始められる。そのぶん伸びの上限が低い',
}

/** How the eras in effect now (and a recession) move this shop's customers: direction only (ui-guidelines §5). */
export function shopFitNow(game: GameState, shopId: ShopId): { tone: 'up' | 'down' | 'flat'; text: string } {
  const def = SHOPS[shopId]
  const up: string[] = []
  const down: string[] = []
  for (const e of currentEras(game)) {
    const m = def.eraMultiplier[e.id as TrendId | ShiftId]
    if (m !== undefined && m > 1) up.push(e.name)
    if (m !== undefined && m < 1) down.push(e.name)
  }
  if (game.world.economy === 'recession' && def.recessionMultiplier < 1) down.push('不況')
  if (up.length === 0 && down.length === 0) return { tone: 'flat', text: '影響は特にない' }
  const parts = [up.length ? `追い風：${up.join('・')}` : '', down.length ? `逆風：${down.join('・')}` : ''].filter(Boolean)
  return { tone: up.length >= down.length ? 'up' : 'down', text: parts.join('／') }
}

/** 「客足 120%（観光の時代 ↑・不況 ↓）」 for the turn report (rules §15.9). */
export function shopFlowText(report: ShopReport, game: GameState): string {
  const reasons = report.flowFactors
    .filter((f) => f.multiplier !== 1)
    .map((f) => `${factorName(f.source, f.id, game)} ${f.multiplier > 1 ? '↑' : '↓'}`)
  return `客足 ${Math.round(report.flow * 100)}%${reasons.length ? `（${reasons.join('・')}）` : ''}`
}

function factorName(source: ShopReport['flowFactors'][number]['source'], id: string, game: GameState): string {
  // 'rival' (rules §20.2.3) is compared as a string so this builds before and after the engine adds it.
  if ((source as string) === 'rival') return '隣のライバルの店'
  // 'land' (rules §21.4): another land's town event brings people and goods for one turn.
  if ((source as string) === 'land') return 'ほかの土地との行き来'
  switch (source) {
    case 'trend':
      return TRENDS[id as TrendId]?.name ?? id
    case 'shift':
      return SHIFTS[id as ShiftId]?.name ?? id
    case 'economy':
      return ECONOMY[id as EconomyState]?.name ?? '景気'
    case 'event':
      return EVENTS[id as EventId] ? `「${EVENTS[id as EventId].omen}」の結末` : '業種の出来事'
    case 'traffic':
      return `人通り（${id in LAND_TEXT[game.player.land].districts ? districtName(game, id as DistrictId) : '町'}）`
    case 'vigor':
      return '町の活気'
    default:
      // 'region' (rules §15.11) and any later source.
      return '住む地域'
  }
}
