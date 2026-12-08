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

/** Foot traffic from the tiles next to one (up, down, left, right), per such tile (rules §16.5.3). */
export const NEIGHBOR_TRAFFIC: Partial<Record<DistrictId, number>> = { station: 10, factory: 5, vacant: -5 }
/** Most a tile gets from stations next to it. */
export const NEIGHBOR_STATION_MAX = 20
export const TRAFFIC_MIN = 0
export const TRAFFIC_MAX = 100
/** The traffic a tile price is set against: price × (traffic + this) / (district traffic + this). */
export const TRAFFIC_PRICE_OFFSET = 60
/** While the pandemic wave lasts, these districts' traffic is multiplied (rules §16.6). */
export const PANDEMIC_DISTRICTS: readonly DistrictId[] = ['station', 'shops']
export const PANDEMIC_TRAFFIC = 0.7

/** The traffic at which a shop's customers are ×1: the shopping street (rules §16.5.2). */
export const SHOP_TRAFFIC_BASE = 60
/** A shop opened on the player's own tile pays no rent: its fixed cost is ×0.25 (rules §16.5.2). */
export const OWN_TILE_SHOP_FIXED_COST = 0.25
/** The town's vigor (rules §20.2.1): 0–100, starting at 30. */
export const VIGOR_START = 30
export const VIGOR_MIN = 0
export const VIGOR_MAX = 100
/**
 * Each time advance: +1 per 2 own buildings with damage under 50 (floored), −1 per one with 50 or more, +1 per 6
 * rival tiles (floored), +2 per own shop, +2 living with a local partner.
 */
export const VIGOR_KEPT_BUILDINGS_PER_POINT = 2
export const VIGOR_PER_NEGLECTED_BUILDING = 1
export const VIGOR_KEPT_DAMAGE_BELOW = 50
export const VIGOR_RIVAL_TILES_PER_POINT = 6
export const VIGOR_PER_SHOP = 2
export const VIGOR_PARTNER_LOCAL = 2
/** While the pandemic wave lasts. */
export const VIGOR_EPIDEMIC = 2
/** Vigor multiplier on tile prices and shop customers: (85 + vigor / 2) / 100, so ×1 at 30. */
export const VIGOR_MULTIPLIER_BASE = 85
export const VIGOR_MULTIPLIER_SLOPE = 0.5
/** Shop customers take half of the vigor's effect: 1 + (multiplier − 1) × 0.5 (tile prices take all of it). */
export const VIGOR_SHOP_SHARE = 0.5

/** Owners and the market (rules §20.2.3). */
export const LISTED_PER_TURN = 3
/** Buying a town tile that is not for sale: asking its owner. */
export const ASK_OWNER_MULTIPLIER = 1.5
export const RIVAL_PRICE_MULTIPLIER = 2
/** The rival starts with the first station tile and the first shopping-street tile in layout order. */
export const RIVAL_START_DISTRICTS: readonly DistrictId[] = ['station', 'shops']
export const RIVAL_MAX_TILES = 12
/** The rival buys one of the last listing's tiles the player left. */
export const RIVAL_PREBUY_CHANCE = 0.5
/** The rival buys the new station's site at the first update after the omen; less often at the life's first omen. */
export const RIVAL_SITE_CHANCE = 0.6
export const RIVAL_SITE_FIRST_CHANCE = 0.3
export const OFFER_CHANCE = 0.2
export const OFFER_MULTIPLIER = 1.4
/** A player's shop next to the rival's shop. */
export const RIVAL_SHOP_FLOW = 0.9
/** World draws of the market each time advance: prebuy, 3 listings, offer (always all of them). */
export const MARKET_DRAWS = 5
/** The town figure (rules §20.2.4): this many tiles and this much vigor. */
export const TOWN_FIGURE_TILES = 8
export const TOWN_FIGURE_VIGOR = 70

/** shop_offer: the shopping-street tile and its shop for 500 + 50% of the tile's price (rules §16.5.1). */
export const SHOP_OFFER_BASE = 500
export const SHOP_OFFER_TILE_SHARE = 0.5

/** Tiles a player can own: the whole town since rules §20.2.2 (the 3-tile limit is gone). */
export const MAX_TILES = 36
/** Damage of a tile with a building when bought (an old building); vacant tiles start at 0. */
export const BOUGHT_DAMAGE = 20
/** Damage added to each owned tile with a building per time advance, up to DAMAGE_MAX (rules §16.4). */
export const DAMAGE_PER_TURN = 8
export const DAMAGE_MAX = 100
/** Value = price × (1 − damage / VALUE_DAMAGE_DIVISOR). */
export const VALUE_DAMAGE_DIVISOR = 200
/** Selling fee on the value. */
export const TILE_SELL_FEE = 0.05
/** Rent per time advance = price × RENT_PER_TURN × (1 − damage / 200): 2% a year (rules §20.2.1). */
export const RENT_PER_TURN = 0.06
/** Repair cost = price × damage / REPAIR_DIVISOR. */
export const REPAIR_DIVISOR = 500
/** Moving to another owned tile in town. Moving in from renting is free. */
export const MOVE_IN_TOWN_COST = 100
/** home_deal: an acquaintance's residential tile at this share of its price (rules §16.3). */
export const HOME_DEAL_RATE = 0.7
