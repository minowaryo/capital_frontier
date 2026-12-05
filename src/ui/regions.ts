import { REGIONS } from '../data/lifeActions.ts'
import { annualIncome, annualLivingCost, shopProjection } from '../engine/game.ts'
import type { GameState, RegionId } from '../engine/types.ts'

/** Picture of each region's home (art-direction §8, life images). */
const IMAGE: Record<RegionId, { src: string; alt: string }> = {
  city: { src: '/images/home-city.webp', alt: '都心の部屋の窓から見る夜景と机' },
  suburb: { src: '/images/home-suburb.webp', alt: '郊外の部屋の窓から見る昼の住宅地' },
  rural: { src: '/images/home-country.webp', alt: '地方の家の縁側から見る畑と山' },
}

export function regionImage(id: RegionId): { src: string; alt: string } {
  return IMAGE[id]
}

/** 「（今より：生活費↑・年収↓…）」: direction only, compared with where the player lives now (ui-guidelines §5). */
export function regionLine(from: RegionId, to: RegionId): string {
  const a = REGIONS[from]
  const b = REGIONS[to]
  const items: [string, number, number][] = [
    ['生活費', a.livingCostMultiplier, b.livingCostMultiplier],
    ['年収', a.salaryMultiplier, b.salaryMultiplier],
    ['家の値段', a.homePriceMultiplier, b.homePriceMultiplier],
    ['店の客足', a.shopFlowMultiplier, b.shopFlowMultiplier],
  ]
  const parts = items.filter(([, x, y]) => x !== y).map(([name, x, y]) => `${name}${y > x ? '↑' : '↓'}`)
  return parts.length ? `（今より：${parts.join('・')}）` : ''
}

/** 「都心」 for the status bar. */
export function regionName(id: RegionId): string {
  return REGIONS[id].name
}

/**
 * Yearly difference if the player lived in `to` with today's job, plan and shop (Fable review F-9).
 * Asks the engine with the region swapped; nothing is changed.
 */
export function moveEstimate(game: GameState, to: RegionId): { income: number; living: number; net: number } {
  const moved: GameState = { ...game, player: { ...game.player, region: to } }
  const earn = (s: GameState) => {
    const i = annualIncome(s)
    return i.salary + i.side + (shopProjection(s)?.profit ?? 0)
  }
  const income = earn(moved) - earn(game)
  const living = annualLivingCost(moved) - annualLivingCost(game)
  return { income, living, net: income - living }
}
