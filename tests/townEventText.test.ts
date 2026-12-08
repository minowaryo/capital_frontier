import { describe, expect, test } from 'vitest'
import { townChangeLine, townEventLine } from '../src/data/townEventText.ts'
import type { TownEventReport } from '../src/engine/types.ts'

const tile = (over: Partial<TownEventReport['myTiles'][number]>): TownEventReport['myTiles'][number] => ({
  tileId: 0,
  districtBefore: 'vacant',
  districtAfter: 'vacant',
  priceBefore: 400,
  priceAfter: 400,
  trafficBefore: 10,
  trafficAfter: 10,
  ...over,
})

// rules §16.6: the life log line is 「{結果の text}。{自分のマスへの効き}」, by district name, never row and column.
describe('町の出来事の人生の記録の1行（rules §16.6）', () => {
  test('自分のマスがなければ結果の文だけになる', () => {
    expect(townEventLine({ eventId: 'big_store', outcomeIndex: 0, changedTiles: [], damaged: [], myTiles: [] })).toBe('駅前に大型店が開業した。')
  })

  test('新駅で自分の空き地が駅前になると、区画と値段の前後が出る', () => {
    const report: TownEventReport = {
      eventId: 'new_station',
      outcomeIndex: 0,
      changedTiles: [5], damaged: [],
      myTiles: [tile({ tileId: 5, districtAfter: 'station', priceAfter: 2500, trafficAfter: 80 })],
    }
    expect(townEventLine(report)).toBe(
      '新しい駅が開業した。あなたの空き地のマスは駅前になり、値段が 400万Cr から 2,500万Cr に、人通りも増えた（+70）',
    )
  })

  test('同じ動きの自分のマスが2つあれば、まとめて数と合計額で出す', () => {
    const report: TownEventReport = {
      eventId: 'lumistone',
      outcomeIndex: 0,
      changedTiles: [], damaged: [],
      myTiles: [
        tile({ tileId: 1, districtBefore: 'factory', districtAfter: 'factory', priceBefore: 900, priceAfter: 1170, trafficBefore: 40, trafficAfter: 60 }),
        tile({ tileId: 2, districtBefore: 'factory', districtAfter: 'factory', priceBefore: 900, priceAfter: 1170, trafficBefore: 40, trafficAfter: 60 }),
      ],
    }
    expect(townEventLine(report)).toBe(
      '新しい鉱物「灯石（ともしいし）」と確認された。あなたの工場のマス 2 つは値段が 1,800万Cr から 2,340万Cr に、人通りも増えた（+20）',
    )
  })

  test('人通りだけが減ったマスは、減った分を出す', () => {
    const report: TownEventReport = {
      eventId: 'big_store',
      outcomeIndex: 0,
      changedTiles: [], damaged: [],
      myTiles: [tile({ districtBefore: 'shops', districtAfter: 'shops', priceBefore: 1500, priceAfter: 1500, trafficBefore: 60, trafficAfter: 45 })],
    }
    expect(townEventLine(report)).toBe('駅前に大型店が開業した。あなたの商店街のマスは人通りが減った（−15）')
  })

  test('町の変化の一言は、変化のある結果だけに出る', () => {
    expect(townChangeLine({ eventId: 'big_store', outcomeIndex: 1, changedTiles: [], damaged: [], myTiles: [] })).toBe('商店街が一つにまとまり、人通りが少し戻った。')
    expect(townChangeLine({ eventId: 'new_station', outcomeIndex: 1, changedTiles: [], damaged: [], myTiles: [] })).toBe('')
  })
})

test('マスの説明に使う出来事の書き出しは連用形で、変化のない結果は空になる', async () => {
  const { townEventLead } = await import('../src/data/townEventText.ts')
  const report = (eventId: TownEventReport['eventId'], outcomeIndex: number): TownEventReport => ({ eventId, outcomeIndex, changedTiles: [], damaged: [], myTiles: [] })
  expect(townEventLead(report('new_station', 0))).toBe('新しい駅が開業し')
  expect(townEventLead(report('big_store', 1))).toBe('大型店の計画が撤回され')
  expect(townEventLead(report('lumistone', 1))).toBe('')
})
