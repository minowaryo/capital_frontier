import { LANDS } from '../data/lands.ts'
import { LAND_TEXT } from '../data/landText.ts'
import { INDUSTRIES, INDUSTRY_IDS } from '../data/rules.ts'
import type { DistrictId, GameState, IndustryId, LandId } from '../engine/types.ts'

/** 「港」「湯の町」: a district's name in the land the player lives in (rules §21.2, f1's words). */
export function districtName(game: GameState, district: DistrictId): string {
  return LAND_TEXT[game.player.land].districts[district]
}

/** One letter for the grid cell: the first of the land's name (駅・港・湯 …). */
export function districtShort(game: GameState, district: DistrictId): string {
  return districtName(game, district).slice(0, 1)
}

/**
 * Where the water runs on the grid (rules §21.2): the river after this column (0-based) in the town and the valley,
 * the coast before the first column at the sea (-1). Drawn only; tiles keep their ids.
 */
// The valley's river runs between columns 2 and 3 like the town's, so the hot-spring town sits on both banks (lands.ts).
export const WATER_AFTER: Record<LandId, number> = { town: 2, valley: 2, sea: -1 }

/**
 * The land's scene (rules §21.1): the sea and the valley have their own picture (bd, 0a440a7); the town shows
 * the town of its era, so it keeps changing with history.
 */
export function landScene(game: GameState, eraImage: { src: string; alt: string }): { src: string; alt: string } {
  const land = game.player.land
  if (land === 'town') return eraImage
  return { src: `/images/land-${land}.webp`, alt: `${LAND_TEXT[land].name}の情景` }
}

/** 「新駅の予定地」「新しい港の予定地」: the tile the land's site event may turn into its station role (rules §21.3.1). */
export function siteLabel(game: GameState): string {
  if (LANDS[game.player.land].siteEvent === 'new_station') return '新駅の予定地'
  return `新しい${districtName(game, 'station')}の予定地`
}

/**
 * 「テクノロジー」「網と舟の工房」: a money placement's name where the player lives (rules §21.3). The town keeps the
 * industry names; elsewhere the placement follows the same world industry under the land's name.
 */
export function placementName(game: GameState, id: IndustryId): string {
  const land = game.player.land
  return land === 'town' ? INDUSTRIES[id].name : LAND_TEXT[land].placements[id].name
}

/** 「テクノロジー株」「網と舟の工房」: the placement as a thing held, for 「…に追い風」 and change chips. */
export function placementNoun(game: GameState, id: IndustryId): string {
  return game.player.land === 'town' ? `${INDUSTRIES[id].name}株` : placementName(game, id)
}

/** 株・株価・株 in the town, 口・1口の値・持ち分 by the sea and in the valley. */
export function stakeWords(game: GameState): { unit: string; price: string; word: string } {
  return LAND_TEXT[game.player.land].stake
}

/** The line over the placements: 「今の時代：4 業種の株と現金」, or the land's four placements and cash. */
export function placementsEraLine(game: GameState): string {
  const land = game.player.land
  if (land === 'town') return '今の時代：4 業種の株と現金'
  return `${LAND_TEXT[land].short}の置き場所：${INDUSTRY_IDS.map((id) => placementName(game, id)).join('・')}と現金`
}
