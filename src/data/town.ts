// The home town's grid (rules §16). Values mirror rules.md; change the doc first.
import type { DistrictId } from '../engine/types.ts'

export interface DistrictDef {
  name: string
  /** Price before the construction price, nation and region (rules §16.2). */
  basePrice: number
  /** Foot traffic, 0–100 (rules §16.1). Fixed for now; §16.5 moves it. */
  footfall: number
  /** Whether the tile has a building: needed to live in or rent out. */
  building: boolean
}

export const DISTRICTS: Record<DistrictId, DistrictDef> = {
  station: { name: '駅前', basePrice: 2500, footfall: 80, building: true },
  shops: { name: '商店街', basePrice: 1500, footfall: 60, building: true },
  homes: { name: '住宅地', basePrice: 1200, footfall: 30, building: true },
  factory: { name: '工場', basePrice: 900, footfall: 40, building: true },
  outskirts: { name: '郊外', basePrice: 700, footfall: 20, building: true },
  vacant: { name: '空き地', basePrice: 400, footfall: 10, building: false },
}

export const TOWN_WIDTH = 6
export const TOWN_HEIGHT = 6

const O = 'outskirts'
const H = 'homes'
const S = 'shops'
const T = 'station'
const F = 'factory'
const V = 'vacant'

/**
 * Districts by tile, row by row from the top (tile id = row × 6 + column). The river runs between
 * columns 2 and 3, with the shopping street on one bank and the station on the other (rules §16.1).
 */
export const TOWN_LAYOUT: readonly DistrictId[] = [
  O, H, S, T, F, V,
  O, H, S, T, F, F,
  H, H, S, T, F, F,
  H, H, S, T, F, V,
  O, H, S, H, O, V,
  O, H, S, H, O, V,
]

/** Tiles a player can own at once (rules §16.3). */
export const MAX_TILES = 3
/** Damage of a tile with a building when bought (an old building); vacant tiles start at 0. */
export const BOUGHT_DAMAGE = 20
/** Damage added to each owned tile with a building per time advance, up to DAMAGE_MAX (rules §16.4). */
export const DAMAGE_PER_TURN = 8
export const DAMAGE_MAX = 100
/** Value = price × (1 − damage / VALUE_DAMAGE_DIVISOR). */
export const VALUE_DAMAGE_DIVISOR = 200
/** Selling fee on the value. */
export const TILE_SELL_FEE = 0.05
/** Rent per time advance = price × RENT_PER_TURN × (1 − damage / 200): 1.5% a year. */
export const RENT_PER_TURN = 0.045
/** Repair cost = price × damage / REPAIR_DIVISOR. */
export const REPAIR_DIVISOR = 500
/** Moving to another owned tile in town. Moving in from renting is free. */
export const MOVE_IN_TOWN_COST = 100
/** home_deal: an acquaintance's residential tile at this share of its price (rules §16.3). */
export const HOME_DEAL_RATE = 0.7
