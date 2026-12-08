import { useState } from 'react'
import { SHOP_IDS, SHOPS } from '../data/possessions.ts'
import { EVENTS, SKILLS } from '../data/rules.ts'
import { fromSavingsLine, VIGOR_HINT, VIGOR_NAME, vigorStage } from '../data/pathsText.ts'
import { DISTRICTS, TOWN_WIDTH } from '../data/town.ts'
import { districtPrice, pendingEvents, repairCost, savingsDraw, shopFixedCost, tileDistrict, tilePrice, tileRent, tileSellValue, tileTraffic, tileValue } from '../engine/game.ts'
import type { Action, DistrictId, GameState, OwnedTile, TownOp, TrafficBreakdown } from '../engine/types.ts'
import { movedText } from './changeText.ts'
import { cr, cssVar } from './format.ts'
import { ActButton, Badge, Card, Meter } from './parts.tsx'
import { regionName } from './regions.ts'
import { SHOP_PITCH, shopFitNow } from './shops.ts'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

/** One character per district for the grid cells; the full name is in the legend and the detail. */
const SHORT: Record<DistrictId, string> = { station: '駅', shops: '商', homes: '住', factory: '工', outskirts: '郊', vacant: '空' }
const DISTRICT_ORDER: DistrictId[] = ['station', 'shops', 'homes', 'factory', 'outskirts', 'vacant']
const USE: Record<OwnedTile['use'], string> = { none: '持っている', live: '住んでいる', rent: '貸している', shop: '店を開いている' }
const MARK: Record<OwnedTile['use'], string> = { none: '持', live: '家', rent: '貸', shop: '店' }

const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`)

/** 「人通り 95（駅前 80、隣：駅前 +10・工場 +5）」 (rules §16.5.3): why this tile is busy or quiet. */
function trafficText(t: TrafficBreakdown): string {
  const parts = [`${DISTRICTS[t.district].name} ${t.base}`]
  if (t.event !== 0) parts.push(`町の出来事 ${signed(t.event)}`)
  if (t.neighbors.length > 0) parts.push(`隣：${t.neighbors.map((n) => `${DISTRICTS[n.district].name} ${signed(n.amount)}`).join('・')}`)
  if (t.pandemic) parts.push('感染症の間は ×0.7')
  return `人通り ${t.total}（${parts.join('、')}）`
}

/** The planned site of the new station while its omen is out (rules §16.6), or null. */
function stationSite(game: GameState): number | null {
  return game.world.town.stationSite
}

/** Column after which the river runs (between the shopping street and the station, rules §16.1). */
const RIVER_AFTER_COLUMN = 2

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
  const lit = new Set(townEvents.flatMap((e) => [...e.changedTiles, ...e.myTiles.map((t) => t.tileId)]))

  return (
    <Card title="町" aside={`${regionName(game.player.region)}の町。あなたのマス ${tiles.length}`}>
      {/* The town's vigor (rules §20.2.1): one value for the whole town that moves prices, rent and footfall. */}
      <div className={styles.vigorRow}>
        <span className={styles.vigorName}>{VIGOR_NAME}</span>
        <span className={styles.vigorBar} role="meter" aria-label={VIGOR_NAME} aria-valuemin={0} aria-valuemax={100} aria-valuenow={game.world.town.vigor} style={cssVar('--w', `${game.world.town.vigor}%`)} />
        <span className="num">{game.world.town.vigor}</span>
        <span className={styles.vigorStage}>{vigorStage(game.world.town.vigor)}</span>
        <span className={styles.vigorHint}>{VIGOR_HINT}</span>
      </div>
      <div className={styles.townGrid} role="grid" aria-label="町のマス目">
        {layout.map((district, id) => {
          const col = id % TOWN_WIDTH
          const row = Math.floor(id / TOWN_WIDTH)
          const t = own(id)
          return (
            <button
              key={id}
              type="button"
              role="gridcell"
              aria-selected={selected === id}
              aria-label={`${DISTRICTS[district].name} ${row + 1}行${col + 1}列${t ? `・${USE[t.use]}` : ''}${lit.has(id) ? '・この3年で変わった' : ''}${site === id ? '・新駅の予定地' : ''}`}
              className={`${styles.townCell} ${styles[`d_${district}`]} ${t ? styles.townOwn : ''} ${lit.has(id) ? styles.townLit : ''} ${site === id ? styles.townSite : ''} ${selected === id ? styles.townSel : ''}`}
              style={cssVar('--cell', `${row + 1} / ${col + 1 + (col > RIVER_AFTER_COLUMN ? 1 : 0)}`)}
              onClick={() => setSelected(id)}
            >
              <span className={styles.townShort}>{SHORT[district]}</span>
              {t ? <span className={styles.townMark}>{MARK[t.use]}</span> : null}
              {site === id ? <span className={styles.townSiteMark}>予定</span> : null}
            </button>
          )
        })}
        <span className={styles.townRiver} aria-hidden="true" />
      </div>

      <ul className={styles.townLegend} aria-label="区画の色">
        {DISTRICT_ORDER.map((d) => (
          <li key={d}>
            <span className={`${styles.townSwatch} ${styles[`d_${d}`]}`} aria-hidden="true" />
            {DISTRICTS[d].name}
          </li>
        ))}
        {site !== null ? (
          <li>
            <span className={`${styles.townSwatch} ${styles.townSwatchSite}`} aria-hidden="true" />
            新駅の予定地（前兆の間）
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
                <span className={`${styles.townSwatch} ${styles[`d_${d}`]}`} aria-hidden="true" /> {DISTRICTS[d].name}
              </span>
              <span className={styles.jobReq}>
                人通り {DISTRICTS[d].footfall}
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
  const act = (op: TownOp): Action => ({ type: 'TOWN_ACTION', tileId, op })
  const traffic = trafficText(tileTraffic(game, tileId))
  const shop = game.player.shop
  const siteOmen = stationSite(game) === tileId ? pendingEvents(game).find((p) => p.eventId === 'new_station') : undefined
  return (
    <div className={styles.townDetail}>
      <div className={styles.townDetailHead}>
        <span className={styles.jobName}>
          {def.name}
        </span>
        {tile ? <Badge tone="accent">{USE[tile.use]}</Badge> : null}
      </div>
      {stationSite(game) === tileId ? (
        <p className={styles.townMoved}>
          新駅の予定地。前兆「{EVENTS.new_station.omen}」の結末で、ここが駅前になるかもしれない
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
          {tile.use === 'shop' && shop ? (
            <p className={styles.jobReq}>
              {SHOPS[shop.shopId].name}（{shop.openedAge}歳で開店、評判 {shop.reputation.toFixed(1)}）。人通りが客足に効く。傷みが進むと評判の上限が下がる。売るとマスごと手放し、店も閉める
            </p>
          ) : null}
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
            shop ? (
              <p className={styles.note}>店は 1 軒まで（今は {SHOPS[shop.shopId].name}）。</p>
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
          <div className={styles.townOps}>
            <ActButton game={game} action={act('buy')} dispatch={dispatch} variant="secondary" showReason>
              {cr(tilePrice(game, tileId))}で買う
            </ActButton>
            <SavingsNote game={game} amount={tilePrice(game, tileId)} />
          </div>
        </>
      )}
    </div>
  )
}

/** Opening a shop on one's own tile (rules §16.5.1): the shop moved here from the possessions tab. */
function ShopChoices({ game, tileId, dispatch }: { game: GameState; tileId: number; dispatch: Props['dispatch'] }) {
  return (
    <details className={styles.howto}>
      <summary>このマスでお店を開く（{SHOP_IDS.length}種から1軒。開いたら「時間と仕事」で店の時間を決める）</summary>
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
          {movedText(e, t)}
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
