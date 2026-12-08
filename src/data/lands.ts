// The birth lands (rules §21): each land swaps the town's district values, layout, pillar pull and town events.
// Values mirror rules.md; change the doc first. Words are f1's (landText.ts).
import type { DistrictId, EventId, LandId, LifeEventId, PillarId, TownEffect } from '../engine/types.ts'
import { DISTRICTS, TOWN_LAYOUT } from './town.ts'

export interface LandDistrict {
  /** Price before the construction price, nation and region (rules §16.2, §21.2). */
  basePrice: number
  /** Foot traffic, 0–100 (rules §16.1, §21.2). */
  footfall: number
}

export interface LandDef {
  /** District values by role; the roles (and which have a building) are the same in every land. */
  districts: Record<DistrictId, LandDistrict>
  /** Districts by tile, row by row from the top (tile id = row × 6 + column). */
  layout: readonly DistrictId[]
  /**
   * The world events that are this land's town events (rules §16.6, §21.3.1): they change this land's town
   * whichever land the player lives in.
   */
  townEvents: readonly EventId[]
  /** The town event whose site (a vacant tile drawn with the omen) becomes this land's station role, if any. */
  siteEvent: EventId | null
  /** Tiles on the shore: a storm damages the player's buildings here (rules §21.3.1). */
  coast: readonly number[]
  /** Town effects that differ from the event's own here, by event and outcome (rules §21.3). */
  townEffects: Partial<Record<EventId, readonly (readonly TownEffect[] | undefined)[]>>
  /** The land's pull on the pillars every time advance, from `minAge` (the age at its start) when given (rules §21.3). */
  pillarDrift: readonly { pillar: PillarId; amount: number; minAge?: number }[]
}

const O = 'outskirts'
const H = 'homes'
const S = 'shops'
const T = 'station'
const F = 'factory'
const V = 'vacant'

const townDistricts = Object.fromEntries(
  (Object.keys(DISTRICTS) as DistrictId[]).map((d) => [d, { basePrice: DISTRICTS[d].basePrice, footfall: DISTRICTS[d].footfall }]),
) as Record<DistrictId, LandDistrict>

export const LAND_IDS: readonly LandId[] = ['town', 'sea', 'valley']

/**
 * Town events that reach the other lands as news when their first outcome happens (rules §21.4): the shop's
 * customers take OTHER_LAND_NEWS_FLOW for the next time advance, as people and goods come and go.
 */
export const OTHER_LAND_NEWS_EVENTS: readonly EventId[] = ['new_station', 'new_route', 'new_spring', 'lumistone']
export const OTHER_LAND_NEWS_FLOW = 1.1

/** Weights of the lands' own life events among their size's candidates (rules §21.3, 909f9b2). */
export const LAND_EVENT_WEIGHTS: Partial<Record<LifeEventId, number>> = { big_catch: 0.5, rockfall: 0.5, poor_catch: 2, vein: 2 }

export const LANDS: Record<LandId, LandDef> = {
  // The town keeps the values of §16 (a life born in the town plays as before).
  town: {
    districts: townDistricts,
    layout: TOWN_LAYOUT,
    townEvents: ['new_station', 'big_store', 'lumistone'],
    siteEvent: 'new_station',
    coast: [],
    townEffects: {},
    pillarDrift: [],
  },
  // The shore is the left column: sandy beaches and the port; the fish market runs inland from it.
  sea: {
    districts: {
      station: { basePrice: 2200, footfall: 80 },
      shops: { basePrice: 1400, footfall: 60 },
      homes: { basePrice: 1000, footfall: 30 },
      factory: { basePrice: 800, footfall: 40 },
      outskirts: { basePrice: 600, footfall: 20 },
      vacant: { basePrice: 300, footfall: 10 },
    },
    layout: [
      V, H, S, H, O, O,
      T, S, S, H, F, O,
      T, H, S, H, F, F,
      V, T, S, H, F, F,
      T, H, S, H, O, F,
      V, V, H, H, O, O,
    ],
    townEvents: ['new_route', 'big_store', 'storm'],
    siteEvent: 'new_route',
    coast: [0, 6, 12, 18, 24, 30],
    townEffects: {},
    pillarDrift: [{ pillar: 'bonds', amount: 1 }],
  },
  // The river runs down the middle (between columns 2 and 3); the hot-spring town sits on both banks.
  valley: {
    districts: {
      station: { basePrice: 2000, footfall: 70 },
      shops: { basePrice: 1300, footfall: 50 },
      homes: { basePrice: 900, footfall: 25 },
      factory: { basePrice: 1000, footfall: 40 },
      outskirts: { basePrice: 500, footfall: 15 },
      vacant: { basePrice: 300, footfall: 5 },
    },
    layout: [
      F, H, S, S, H, F,
      F, H, T, T, H, F,
      O, H, T, T, H, O,
      O, H, S, S, H, V,
      O, S, S, H, H, V,
      O, V, O, F, V, F,
    ],
    townEvents: ['new_spring', 'big_store', 'lumistone'],
    siteEvent: 'new_spring',
    coast: [],
    // Lumistone confirmed matters more in the valley: the mines' base price ×1.5 and vigor +15 (town ×1.3, +10).
    townEffects: {
      lumistone: [
        [
          { kind: 'traffic', district: 'factory', amount: 20 },
          { kind: 'nearTraffic', district: 'factory', amount: 10 },
          { kind: 'price', district: 'factory', multiplier: 1.5 },
          { kind: 'vigor', amount: 15, reason: 'lumistone' },
        ],
      ],
    },
    pillarDrift: [
      { pillar: 'purpose', amount: 1 },
      // The body wears from 40 (rules §21.3, 909f9b2: from 20 the valley's health averaged 42).
      { pillar: 'health', amount: -1, minAge: 40 },
    ],
  },
}
