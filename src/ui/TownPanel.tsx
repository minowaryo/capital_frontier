import { useState } from 'react'
import { SHOP_IDS, SHOP_MAX, SHOPS, STAFF_HOURS, STAFF_PAY_PER_YEAR, STAFF_PER_SHOP_MAX } from '../data/possessions.ts'
import { EVENTS, SKILLS, START_AGE } from '../data/rules.ts'
import {
  fromSavingsLine,
  RIVAL_OFFER_ACCEPT,
  RIVAL_OFFER_IGNORE,
  RIVAL_SHOP_NEAR,
  RIVAL_TEXT,
  rivalJob,
  rivalOfferLine,
  siteBuybackLine,
  TOWN_FACE_NAME,
  tileOwnerLine,
  VIGOR_HINT,
  VIGOR_NAME,
  vigorStage,
} from '../data/pathsText.ts'
import { LANDS } from '../data/lands.ts'
import { LAND_TEXT, landEventWords } from '../data/landText.ts'
import { DISTRICTS, TOWN_WIDTH } from '../data/town.ts'
import { buyPrice, districtPrice, isTownFigure, neighborTiles, pendingEvents, repairCost, savingsDraw, shopFixedCost, shopProjection, tileDistrict, tilePrice, tileRent, tileSellValue, tileOwner, tileTraffic, tileValue } from '../engine/game.ts'
import type { Action, DistrictId, GameState, OwnedShop, OwnedTile, TownOp, TrafficBreakdown } from '../engine/types.ts'
import { movedText } from './changeText.ts'
import { districtName, districtShort, siteLabel, WATER_AFTER } from './land.ts'
import { cr, cssVar, signedCr } from './format.ts'
import { ActButton, Badge, Card, Meter, SceneImage } from './parts.tsx'
import { regionName } from './regions.ts'
import { SHOP_PITCH, shopFitNow } from './shops.ts'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

const DISTRICT_ORDER: DistrictId[] = ['station', 'shops', 'homes', 'factory', 'outskirts', 'vacant']
const USE: Record<OwnedTile['use'], string> = { none: '持っている', live: '住んでいる', rent: '貸している', shop: '店を開いている' }
const MARK: Record<OwnedTile['use'], string> = { none: '持', live: '家', rent: '貸', shop: '店' }

const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`)

/** 「人通り 95（駅前 80、隣：駅前 +10・工場 +5）」 (rules §16.5.3): why this tile is busy or quiet. */
function trafficText(t: TrafficBreakdown, game: GameState): string {
  const parts = [`${districtName(game, t.district)} ${t.base}`]
  if (t.event !== 0) parts.push(`町の出来事 ${signed(t.event)}`)
  if (t.neighbors.length > 0) parts.push(`隣：${t.neighbors.map((n) => `${districtName(game, n.district)} ${signed(n.amount)}`).join('・')}`)
  if (t.pandemic) parts.push('感染症の間は ×0.7')
  return `人通り ${t.total}（${parts.join('、')}）`
}

/** The planned site of the new station while its omen is out (rules §16.6), or null. */
function stationSite(game: GameState): number | null {
  return game.world.town.stationSite
}

/** The site event's omen in this land (rules §16.6, §21.3.1), for the note on the site tile. */
function siteOmenText(game: GameState): string {
  const id = LANDS[game.player.land].siteEvent
  if (id === null) return ''
  return landEventWords(game.player.land, id)?.omen ?? EVENTS[id].omen
}

/** Grid tracks with the water (a river, or the shore at the sea) drawn after column `after` (rules §21.2). */
function gridColumns(after: number): string {
  const cols = (n: number) => (n > 0 ? `repeat(${n}, minmax(0, 1fr))` : '')
  return [cols(after + 1), '14px', cols(TOWN_WIDTH - 1 - after)].filter(Boolean).join(' ')
}

/**
 * The home town (rules §16): a 6×6 grid of districts beside a river. Press a tile to see its price,
 * foot traffic and, for one's own tiles, damage, value and rent; then buy, live, rent, repair or sell.
 */
export function TownPanel({ game, dispatch }: Props) {
  const tiles = game.player.tiles
  // The layout is part of the world: a new station can turn a vacant lot into a station tile (rules §16.6).
  const layout = game.world.town.layout
  const [selected, setSelected] = useState<number>(() => tiles.find((t) => t.use === 'live')?.tileId ?? tiles[0]?.tileId ?? layout.indexOf('homes'))
  const own = (id: number) => tiles.find((t) => t.tileId === id) ?? null
  // Tiles a town event changed in the last three years glow, so the news reads on the map (rules §16.6).
  const townEvents = game.lastReport?.town.events ?? []
  const site = stationSite(game)
  const rivalShops = new Set(game.world.town.rivalShops)
  const listed = new Set(game.world.town.listed)
  const hasRival = game.world.town.rivalTiles.length > 0
  const lit = new Set(townEvents.flatMap((e) => [...e.changedTiles, ...e.myTiles.map((t) => t.tileId)]))
  const water = WATER_AFTER[game.player.land]
  const siteName = siteLabel(game)
  const footfall = LANDS[game.player.land].districts

  return (
    <Card title="町" aside={`${game.player.land === 'town' ? `${regionName(game.player.region)}の町` : LAND_TEXT[game.player.land].name}。あなたのマス ${tiles.length}${isTownFigure(game) ? `・${TOWN_FACE_NAME}` : ''}`}>
      <OfferCard game={game} dispatch={dispatch} />
      {/* The town's vigor (rules §20.2.1): one value for the whole town that moves prices, rent and footfall. */}
      <div className={styles.vigorRow}>
        <span className={styles.vigorName}>{VIGOR_NAME}</span>
        <span className={styles.vigorBar} role="meter" aria-label={VIGOR_NAME} aria-valuemin={0} aria-valuemax={100} aria-valuenow={game.world.town.vigor} style={cssVar('--w', `${game.world.town.vigor}%`)} />
        <span className="num">{game.world.town.vigor}</span>
        <span className={styles.vigorStage}>{vigorStage(game.world.town.vigor)}</span>
        <span className={styles.vigorHint}>{VIGOR_HINT}</span>
      </div>
      <RivalRow game={game} />
      <div className={styles.townGrid} role="grid" aria-label="町のマス目" style={cssVar('--cols', gridColumns(water))}>
        {layout.map((district, id) => {
          const col = id % TOWN_WIDTH
          const row = Math.floor(id / TOWN_WIDTH)
          const t = own(id)
          const owner = t ? 'me' : tileOwner(game, id)
          const rivalShop = rivalShops.has(id)
          const forSale = !t && listed.has(id)
          return (
            <button
              key={id}
              type="button"
              role="gridcell"
              aria-selected={selected === id}
              aria-label={`${districtName(game, district)} ${row + 1}行${col + 1}列${t ? `・${USE[t.use]}` : ''}${lit.has(id) ? '・この3年で変わった' : ''}${site === id ? `・${siteName}` : ''}${owner === 'rival' ? `・${RIVAL_TEXT.name}の${rivalShop ? '店' : 'マス'}` : ''}${forSale ? '・売り出し中' : ''}`}
              className={`${styles.townCell} ${styles[`d_${district}`]} ${t ? styles.townOwn : ''} ${lit.has(id) ? styles.townLit : ''} ${site === id ? styles.townSite : ''} ${owner === 'rival' ? styles.townRival : ''} ${forSale ? styles.townSale : ''} ${selected === id ? styles.townSel : ''}`}
              style={cssVar('--cell', `${row + 1} / ${col + 1 + (col > water ? 1 : 0)}`)}
              onClick={() => setSelected(id)}
            >
              <span className={styles.townShort}>{districtShort(game, district)}</span>
              {t ? <span className={styles.townMark}>{MARK[t.use]}</span> : null}
              {site === id ? <span className={styles.townSiteMark}>予</span> : null}
              {owner === 'rival' ? <span className={styles.townRivalMark}>{rivalShop ? '店' : RIVAL_TEXT.name.slice(0, 1)}</span> : null}
            </button>
          )
        })}
        <span className={styles.townRiver} aria-hidden="true" style={cssVar('--water', `${water + 2}`)} />
      </div>

      <ul className={styles.townLegend} aria-label="区画の色">
        {DISTRICT_ORDER.map((d) => (
          <li key={d}>
            <span className={`${styles.townSwatch} ${styles[`d_${d}`]}`} aria-hidden="true" />
            {districtName(game, d)}
          </li>
        ))}
        {hasRival ? (
          <li>
            <span className={`${styles.townSwatch} ${styles.townSwatchRival}`} aria-hidden="true" />
            {RIVAL_TEXT.name}のマス（店は「店」）
          </li>
        ) : null}
        {listed.size > 0 ? (
          <li>
            <span className={`${styles.townSwatch} ${styles.townSwatchSale}`} aria-hidden="true" />
            売り出し中（この3年だけ、値段のまま買える）
          </li>
        ) : null}
        {site !== null ? (
          <li>
            <span className={`${styles.townSwatch} ${styles.townSwatchSite}`} aria-hidden="true" />
            「予」{siteName}（前兆の間）
          </li>
        ) : null}
        {lit.size > 0 ? (
          <li>
            <span className={`${styles.townSwatch} ${styles.townSwatchLit}`} aria-hidden="true" />
            この3年の町の出来事で変わったマス
          </li>
        ) : null}
      </ul>

      <RepairAll game={game} dispatch={dispatch} />

      <TileDetail game={game} tileId={selected} tile={own(selected)} dispatch={dispatch} />

      <details className={styles.howto}>
        <summary>区画と今の値段</summary>
        {DISTRICT_ORDER.map((d) => (
          <div key={d} className={styles.assetRow}>
            <span>
              <span className={styles.jobName}>
                <span className={`${styles.townSwatch} ${styles[`d_${d}`]}`} aria-hidden="true" /> {districtName(game, d)}
              </span>
              <span className={styles.jobReq}>
                人通り {footfall[d].footfall}
                {DISTRICTS[d].building ? '' : '。建物がないので、住む・貸すはできない（持っておくだけ）'}
              </span>
            </span>
            <span className={styles.salary}>{cr(districtPrice(game, d))}</span>
          </div>
        ))}
        <p className={styles.note}>値段は建設・不動産の株価で動く。自分のマスは3年ごとに傷み、家賃と評価額が下がる。直すと戻る。</p>
      </details>
    </Card>
  )
}

function TileDetail({ game, tileId, tile, dispatch }: { game: GameState; tileId: number; tile: OwnedTile | null; dispatch: Props['dispatch'] }) {
  const district = tileDistrict(tileId, game)
  if (district === null) return null
  const def = DISTRICTS[district]
  const name = districtName(game, district)
  const siteEvent = LANDS[game.player.land].siteEvent
  const act = (op: TownOp): Action => ({ type: 'TOWN_ACTION', tileId, op })
  const traffic = trafficText(tileTraffic(game, tileId), game)
  const shop = game.player.shops.find((x) => x.tileId === tileId) ?? null
  const shopCount = game.player.shops.length
  // What buying costs now: listed at its price, ×1.5 from a town owner, ×2 from the rival (rules §20.2.3).
  const price = buyPrice(game, tileId)
  const owner = tileOwner(game, tileId)
  const nearRivalShop = neighborTiles(tileId).some((id) => game.world.town.rivalShops.includes(id))
  const siteOmen = stationSite(game) === tileId ? pendingEvents(game).find((p) => p.eventId === siteEvent) : undefined
  return (
    <div className={styles.townDetail}>
      <div className={styles.townDetailHead}>
        <span className={styles.jobName}>
          {name}
        </span>
        {tile ? <Badge tone="accent">{USE[tile.use]}</Badge> : null}
      </div>
      {stationSite(game) === tileId ? (
        <p className={styles.townMoved}>
          {siteLabel(game)}。前兆「{siteOmenText(game)}」の結末で、ここが{districtName(game, 'station')}になるかもしれない
          {siteOmen ? `（あと${siteOmen.yearsLeft}年）` : ''}
        </p>
      ) : null}
      {tile ? (
        <>
          <p className={styles.jobReq}>
            {tile.boughtAge}歳で {cr(tile.price)} で買った。今の値段 {cr(tilePrice(game, tileId))}・評価額 {cr(tileValue(game, tile))}（売ると{' '}
            {cr(tileSellValue(game, tile))}）。{traffic}
          </p>
          <TileMoved game={game} tileId={tileId} />
          {tile.use === 'shop' && nearRivalShop ? <p className={styles.townMoved}>{RIVAL_SHOP_NEAR}</p> : null}
          {tile.use === 'shop' && shop ? <ShopLine game={game} shop={shop} /> : null}
          {def.building ? (
            <div className={styles.townDamage}>
              <span className={styles.statLabel}>傷み</span>
              <Meter value={Math.round(tile.damage / 10)} max={10} label="傷み" />
              <span className="num">{tile.damage}</span>
              <span className={styles.jobReq}>
                {tile.use === 'rent' ? `次の家賃 ${cr(tileRent(game, tile))}` : `貸すと家賃 ${cr(tileRent(game, tile))}`}
                {tile.damage > 0 ? `・直すと ${cr(repairCost(game, tile))}` : ''}
              </span>
            </div>
          ) : null}
          <div className={styles.townOps}>
            {tile.use !== 'live' && def.building ? (
              <ActButton game={game} action={act('live')} dispatch={dispatch} variant="ghost" showReason>
                住む
              </ActButton>
            ) : null}
            {tile.use === 'rent' ? (
              <ActButton game={game} action={act('stop_rent')} dispatch={dispatch} variant="ghost" showReason>
                貸すのをやめる
              </ActButton>
            ) : tile.use === 'none' && def.building ? (
              <ActButton game={game} action={act('rent')} dispatch={dispatch} variant="ghost" showReason>
                貸す
              </ActButton>
            ) : null}
            {tile.use === 'shop' && shop && game.player.shops[0] !== shop ? (
              <ActButton game={game} action={act('stand')} dispatch={dispatch} variant="ghost" showReason>
                この店に立つ
              </ActButton>
            ) : null}
            {/* Hired people and helping children share the places (rules §20.4.5, backlog CX-9). */}
            {shop && shop.staff + shop.family < STAFF_PER_SHOP_MAX ? (
              <ActButton game={game} action={act('hire')} dispatch={dispatch} variant="ghost" showReason>
                人を雇う（年 {cr(STAFF_PAY_PER_YEAR)}）
              </ActButton>
            ) : null}
            {shop && shop.staff > 0 ? (
              <ActButton game={game} action={act('let_go')} dispatch={dispatch} variant="ghost" showReason>
                1 人手放す
              </ActButton>
            ) : null}
            {tile.use === 'shop' ? (
              <ActButton game={game} action={act('close_shop')} dispatch={dispatch} variant="ghost" showReason>
                店を閉める
              </ActButton>
            ) : null}
            {tile.damage > 0 ? (
              <ActButton game={game} action={act('repair')} dispatch={dispatch} variant="ghost" showReason>
                直す
              </ActButton>
            ) : null}
            {tile.damage > 0 ? <SavingsNote game={game} amount={repairCost(game, tile)} /> : null}
            <ActButton game={game} action={act('sell')} dispatch={dispatch} variant="ghost" showReason>
              売る
            </ActButton>
          </div>
          {tile.use === 'none' && def.building ? (
            shopCount >= SHOP_MAX ? (
              <p className={styles.note}>店は {SHOP_MAX} 軒まで（今は {game.player.shops.map((x) => SHOPS[x.shopId].name).join('・')}）。</p>
            ) : (
              <ShopChoices game={game} tileId={tileId} dispatch={dispatch} />
            )
          ) : null}
        </>
      ) : (
        <>
          <p className={styles.jobReq}>
            今の値段 {cr(tilePrice(game, tileId))}・{traffic}。
            {def.building ? '買ったら住む・貸す・店を開くができる（古い建物なので傷み 20 から）。' : '建物がない。持っておくだけ。'}
          </p>
          <p className={styles.townOwnerLine}>
            {/* The planned station site in the rival's hands can be bought back before the outcome (rules §20.2.3). */}
            {owner === 'rival' && stationSite(game) === tileId && price !== null
              ? siteBuybackLine(price, game.player.land)
              : tileOwnerLine(owner === 'rival' ? 'rival' : 'town', game.world.town.listed.includes(tileId))}
          </p>
          <div className={styles.townOps}>
            <ActButton game={game} action={act('buy')} dispatch={dispatch} variant="secondary" showReason>
              {cr(price ?? tilePrice(game, tileId))}で買う
            </ActButton>
            <SavingsNote game={game} amount={price ?? tilePrice(game, tileId)} />
          </div>
        </>
      )}
    </div>
  )
}

/**
 * Who works in a shop besides the player: hired people and helping children share STAFF_PER_SHOP_MAX places
 * (rules §20.4.5, backlog CX-9), so a place a child fills is not shown as free.
 */
function helpersText(shop: OwnedShop): string {
  const free = Math.max(0, STAFF_PER_SHOP_MAX - shop.staff - shop.family)
  const family = shop.family > 0 ? `・家族 ${shop.family}` : ''
  return `雇った人 ${shop.staff}${family}、空き ${free}/${STAFF_PER_SHOP_MAX}`
}

/**
 * A shop of mine on its tile (rules §20.3): whether the player stands in it, the people hired, and what it is set to
 * earn a year under today's world.
 */
function ShopLine({ game, shop }: { game: GameState; shop: OwnedShop }) {
  const standing = game.player.shops[0] === shop
  const projected = shopProjection(game)?.shops.find((x) => x.shop.tileId === shop.tileId)
  const hours = projected?.hours ?? 0
  return (
    <p className={styles.jobReq}>
      {SHOPS[shop.shopId].name}（{shop.openedAge}歳で開店、評判 {shop.reputation.toFixed(1)}）。
      {standing ? `あなたが立つ店（自分の時間 ${game.player.plan.shop}）` : 'あなたは立っていない'}・{helpersText(shop)}（1 人 {STAFF_HOURS} 時間）。
      店の時間 {hours}
      {projected ? `、今の見込み 年${signedCr(projected.profit)}` : ''}
      {hours === 0 ? '（誰もいないと売上がなく、評判も落ちる）' : ''}。人通りが客足に効く。傷みが進むと評判の上限が下がる。売るとマスごと手放し、店も閉める
    </p>
  )
}

/** Opening a shop on one's own tile (rules §16.5.1): the shop moved here from the possessions tab. */
function ShopChoices({ game, tileId, dispatch }: { game: GameState; tileId: number; dispatch: Props['dispatch'] }) {
  return (
    <details className={styles.howto}>
      <summary>
        このマスでお店を開く（{SHOP_IDS.length}種から1軒。店は {SHOP_MAX} 軒まで。
        {game.player.shops.length === 0 ? '開いたら「時間と仕事」で店の時間を決める' : '2 軒目からは人を雇って回す。同じ種類なら評判の一部を引き継ぐ'}）
      </summary>
      {SHOP_IDS.map((id) => {
        const def = SHOPS[id]
        const fit = shopFitNow(game, id)
        return (
          <div key={id} className={styles.assetRow}>
            <span>
              <span className={styles.jobName}>{def.name}</span>
              <span className={styles.jobReq}>
                {SHOP_PITCH[id]}。{SKILLS[def.skill].name}が効く。年の固定費 {cr(shopFixedCost(game, id))}
              </span>
              <span className={`${styles.jobReq} ${styles[fit.tone]}`}>今の時代：{fit.text}</span>
              <SavingsNote game={game} amount={def.openingCost} />
            </span>
            <span className={styles.salary}>{cr(def.openingCost)}</span>
            <ActButton game={game} action={{ type: 'TOWN_ACTION', tileId, op: 'shop', shopId: id }} dispatch={dispatch} variant="ghost" showReason>
              開く
            </ActButton>
          </div>
        )
      })}
    </details>
  )
}

/** What the last three years' town events did to this tile of mine (rules §16.6), before and after. */
function TileMoved({ game, tileId }: { game: GameState; tileId: number }) {
  const moves = (game.lastReport?.town.events ?? []).flatMap((e) => e.myTiles.filter((t) => t.tileId === tileId).map((t) => ({ e, t })))
  if (moves.length === 0) return null
  return (
    <>
      {moves.map(({ e, t }) => (
        <p key={e.eventId} className={styles.townMoved}>
          {movedText(e, t, game)}
        </p>
      ))}
    </>
  )
}

/**
 * 「蓄えから 1,240万Cr を出します（手数料 12万Cr）」 before a payment the cash alone cannot cover (rules §20.1):
 * the engine sells shares along the policy. Nothing when the cash covers it or even the savings fall short.
 */
function SavingsNote({ game, amount }: { game: GameState; amount: number }) {
  const draw = savingsDraw(game, amount)
  if (!draw || draw.sales.length === 0) return null
  return <span className={styles.savingsNote}>{fromSavingsLine(draw.drawn, draw.fee)}</span>
}

/** 「まとめて直す」 (rules §20.2.2): every damaged tile of mine at once, the costs summed. Hidden when none is damaged. */
function RepairAll({ game, dispatch }: { game: GameState; dispatch: Props['dispatch'] }) {
  const damaged = game.player.tiles.filter((t) => t.damage > 0)
  if (damaged.length < 2) return null
  const cost = damaged.reduce((sum, t) => sum + repairCost(game, t), 0)
  return (
    <div className={styles.townOps}>
      <ActButton game={game} action={{ type: 'TOWN_ACTION', tileId: damaged[0].tileId, op: 'repair_all' }} dispatch={dispatch} variant="secondary" showReason>
        傷んだマス {damaged.length} つをまとめて直す（{cr(cost)}）
      </ActButton>
      <SavingsNote game={game} amount={cost} />
    </div>
  )
}

/**
 * The rival (rules §20.2.3, f1's words): face, name, work and one line, with how many tiles he holds. He ages with the
 * player like the people one meets: the picture's age at 20 plus the years since (f1 review).
 */
function RivalRow({ game }: { game: GameState }) {
  const held = game.world.town.rivalTiles.length
  const age = RIVAL_TEXT.age + game.age - START_AGE
  if (held === 0) return null
  return (
    <div className={styles.rivalRow}>
      <SceneImage src={`/images/${RIVAL_TEXT.image}.webp`} alt={`${RIVAL_TEXT.name}（${RIVAL_TEXT.job}）`} fallbackClass={styles.sceneFallback} className={styles.partnerFace} />
      <span>
        <span className={styles.jobName}>
          ライバル：{RIVAL_TEXT.name}（{age}、{rivalJob(age)}）
        </span>
        <span className={styles.jobReq}>
          {RIVAL_TEXT.values}。持っているマス {held}
          {game.world.town.rivalShops.length > 0 ? `・店 ${game.world.town.rivalShops.length}` : ''}
        </span>
      </span>
    </div>
  )
}

/**
 * The rival's buy-out offer on one of my tiles (rules §20.2.3), until the next time advance: sell, or leave it
 * (then his shop opens next to it). Leaving it only puts the card away; the engine treats no answer as no.
 */
function OfferCard({ game, dispatch }: { game: GameState; dispatch: Props['dispatch'] }) {
  const offer = game.world.town.offer
  const [hidden, setHidden] = useState<string | null>(null)
  if (!offer) return null
  const key = `${game.age}-${offer.tileId}`
  if (hidden === key) return null
  const district = tileDistrict(offer.tileId, game)
  if (district === null) return null
  return (
    <div className={styles.offerCard} role="group" aria-label="買収の話">
      <SceneImage src={`/images/${RIVAL_TEXT.image}.webp`} alt={`${RIVAL_TEXT.name}（${RIVAL_TEXT.job}）`} fallbackClass={styles.sceneFallback} className={styles.partnerFace} />
      <p className={styles.offerText}>{rivalOfferLine(district, offer.price, game.player.land)}</p>
      <div className={styles.townOps}>
        <ActButton game={game} action={{ type: 'TOWN_ACTION', tileId: offer.tileId, op: 'accept_offer' }} dispatch={dispatch} variant="secondary" showReason>
          {RIVAL_OFFER_ACCEPT}
        </ActButton>
        <button type="button" className={styles.ghost} onClick={() => setHidden(key)}>
          {RIVAL_OFFER_IGNORE}
        </button>
      </div>
    </div>
  )
}
