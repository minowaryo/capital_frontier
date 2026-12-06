import { useState } from 'react'
import { DISTRICTS, MAX_TILES, TOWN_LAYOUT, TOWN_WIDTH } from '../data/town.ts'
import { districtPrice, repairCost, tileDistrict, tilePrice, tileRent, tileSellValue, tileValue } from '../engine/game.ts'
import type { Action, DistrictId, GameState, OwnedTile, TownOp } from '../engine/types.ts'
import { cr, cssVar } from './format.ts'
import { ActButton, Badge, Card, Meter } from './parts.tsx'
import { regionName } from './regions.ts'
import styles from './ui.module.css'

interface Props {
  game: GameState
  dispatch: (action: Action) => void
}

/** One character per district for the grid cells; the full name is in the legend and the detail. */
const SHORT: Record<DistrictId, string> = { station: '駅', shops: '商', homes: '住', factory: '工', outskirts: '郊', vacant: '空' }
const DISTRICT_ORDER: DistrictId[] = ['station', 'shops', 'homes', 'factory', 'outskirts', 'vacant']
// 'shop' is named ahead of rules §16.5 (74) so this builds before and after it.
const USE: Record<OwnedTile['use'] | 'shop', string> = { none: '持っている', live: '住んでいる', rent: '貸している', shop: '店を開いている' }
const MARK: Record<OwnedTile['use'] | 'shop', string> = { none: '持', live: '家', rent: '貸', shop: '店' }

/** Column after which the river runs (between the shopping street and the station, rules §16.1). */
const RIVER_AFTER_COLUMN = 2

/**
 * The home town (rules §16): a 6×6 grid of districts beside a river. Press a tile to see its price,
 * foot traffic and, for one's own tiles, damage, value and rent; then buy, live, rent, repair or sell.
 */
export function TownPanel({ game, dispatch }: Props) {
  const tiles = game.player.tiles
  const [selected, setSelected] = useState<number>(() => tiles.find((t) => t.use === 'live')?.tileId ?? tiles[0]?.tileId ?? TOWN_LAYOUT.indexOf('homes'))
  const own = (id: number) => tiles.find((t) => t.tileId === id) ?? null

  return (
    <Card title="町" aside={`${regionName(game.player.region)}の町。マスは${MAX_TILES}つまで持てる（今 ${tiles.length}）`}>
      <div className={styles.townGrid} role="grid" aria-label="町のマス目">
        {TOWN_LAYOUT.map((district, id) => {
          const col = id % TOWN_WIDTH
          const row = Math.floor(id / TOWN_WIDTH)
          const t = own(id)
          return (
            <button
              key={id}
              type="button"
              role="gridcell"
              aria-selected={selected === id}
              aria-label={`${DISTRICTS[district].name} ${row + 1}行${col + 1}列${t ? `・${USE[t.use]}` : ''}`}
              className={`${styles.townCell} ${styles[`d_${district}`]} ${t ? styles.townOwn : ''} ${selected === id ? styles.townSel : ''}`}
              style={cssVar('--cell', `${row + 1} / ${col + 1 + (col > RIVER_AFTER_COLUMN ? 1 : 0)}`)}
              onClick={() => setSelected(id)}
            >
              <span className={styles.townShort}>{SHORT[district]}</span>
              {t ? <span className={styles.townMark}>{MARK[t.use]}</span> : null}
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
      </ul>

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
  const district = tileDistrict(tileId)
  if (district === null) return null
  const def = DISTRICTS[district]
  const act = (op: TownOp): Action => ({ type: 'TOWN_ACTION', tileId, op })
  return (
    <div className={styles.townDetail}>
      <div className={styles.townDetailHead}>
        <span className={styles.jobName}>
          {def.name}
        </span>
        {tile ? <Badge tone="accent">{USE[tile.use]}</Badge> : null}
      </div>
      {tile ? (
        <>
          <p className={styles.jobReq}>
            {tile.boughtAge}歳で {cr(tile.price)} で買った。今の値段 {cr(tilePrice(game, tileId))}・評価額 {cr(tileValue(game, tile))}（売ると{' '}
            {cr(tileSellValue(game, tile))}）。人通り {def.footfall}
          </p>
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
            {tile.damage > 0 ? (
              <ActButton game={game} action={act('repair')} dispatch={dispatch} variant="ghost" showReason>
                直す
              </ActButton>
            ) : null}
            <ActButton game={game} action={act('sell')} dispatch={dispatch} variant="ghost" showReason>
              売る
            </ActButton>
          </div>
        </>
      ) : (
        <>
          <p className={styles.jobReq}>
            今の値段 {cr(tilePrice(game, tileId))}・人通り {def.footfall}。
            {def.building ? '買ったら住むか貸せる（古い建物なので傷み 20 から）。' : '建物がない。持っておくだけ。'}
          </p>
          <div className={styles.townOps}>
            <ActButton game={game} action={act('buy')} dispatch={dispatch} variant="secondary" showReason>
              {cr(tilePrice(game, tileId))}で買う
            </ActButton>
          </div>
        </>
      )}
    </div>
  )
}
