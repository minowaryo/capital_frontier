// The player's family as the screens tell it (rules §20.4): children by name and age, and what a life leaves.
import { CHILD_GROWN_AGE, CHILDREN } from '../data/family.ts'
import { SHOPS } from '../data/possessions.ts'
import type { Child, GameState } from '../engine/types.ts'
import { districtName } from './land.ts'

const childOf = (c: Child) => CHILDREN[c.nameIndex] ?? CHILDREN[0]

/** 「ミナ（12歳）」, with where a grown child is: 「ハル（23歳・食堂を手伝う）」. */
export function childLine(game: GameState, c: Child): string {
  const age = game.age - c.bornAge
  const where =
    c.path === 'help_shop' ? (c.shopTileId !== null ? '・店を手伝う' : '・近くに住む') : c.path === 'own_way' ? '・自分の道へ' : ''
  return `${childOf(c).name}（${age}歳${age >= CHILD_GROWN_AGE ? where : ''}）`
}

/** 「子ども ミナ（12歳）・ハル（8歳）、孫 1 人」, or '' with no family besides the partner. */
export function familyLine(game: GameState): string {
  const p = game.player
  const parts = [
    p.children.length > 0 ? `子ども ${p.children.map((c) => childLine(game, c)).join('・')}` : '',
    p.grandchildren > 0 ? `孫 ${p.grandchildren} 人` : '',
  ].filter(Boolean)
  return parts.join('、')
}

/**
 * What a life leaves (rules §20.4.4): a child who carries on a shop by name (「娘のミナが駅前の食堂を継いだ」), then the
 * tiles, shops and family in one line. Net worth is counted as before.
 */
export function legacyLines(game: GameState): string[] {
  const p = game.player
  const heirs = p.children.flatMap((c) => {
    const shop = c.shopTileId !== null ? p.shops.find((s) => s.tileId === c.shopTileId) : undefined
    if (!shop) return []
    const district = game.world.town.layout[shop.tileId]
    return [`${childOf(c).word}の${childOf(c).name}が${districtName(game, district)}の${SHOPS[shop.shopId].name}を継いだ`]
  })
  const counts = [
    p.tiles.length > 0 ? `町のマス ${p.tiles.length}` : '',
    p.shops.length > 0 ? `店 ${p.shops.length} 軒` : '',
    p.children.length > 0 ? `子ども ${p.children.length} 人` : '',
    p.grandchildren > 0 ? `孫 ${p.grandchildren} 人` : '',
  ].filter(Boolean)
  return [...heirs, ...(counts.length > 0 ? [`残したもの：${counts.join('・')}`] : [])]
}
