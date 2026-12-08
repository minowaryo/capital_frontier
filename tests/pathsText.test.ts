import { describe, expect, test } from 'vitest'
import {
  CHILD_NAMES,
  PARTNER_DREAM_BODY,
  RIVAL_TEXT,
  fromSavingsLine,
  legacyLines,
  rivalBoughtLine,
  rivalOfferLine,
  rivalJob,
  siteBuybackLine,
  vigorLine,
  vigorStage,
} from '../src/data/pathsText.ts'
import { PEOPLE } from '../src/data/people.ts'

describe('株以外の勝ち筋の文面（rules §20）', () => {
  test('蓄えから払う前の案内は、出す額と手数料を桁区切りで出す（§20.1）', () => {
    expect(fromSavingsLine(1240, 12)).toBe('蓄えから 1,240万Cr を出します（手数料 12万Cr）')
  })

  test('ライバルの文は名前と区画の名前で書き、行と列の番号を出さない（§20.2.3）', () => {
    expect(rivalBoughtLine('shops', false)).toBe(`ライバルの${RIVAL_TEXT.name}が、商店街のマスを買った。`)
    expect(rivalBoughtLine('vacant', true)).toBe(`ライバルの${RIVAL_TEXT.name}が、新しい駅の予定地を先に買った。`)
    expect(rivalOfferLine('station', 3500)).toContain('駅前のマスを 3,500万Cr で')
    expect(rivalBoughtLine('vacant', true, 'new_route')).toBe(`ライバルの${RIVAL_TEXT.name}が、新しい航路の港になる砂浜を先に買った。`)
    expect(siteBuybackLine(800)).toBe(
      `新しい駅の予定地は${RIVAL_TEXT.name}のものになった。結果が出る前なら、${RIVAL_TEXT.name}から値段の 2 倍（800万Cr）で買い戻せる`,
    )
  })

  test('海と谷では、ライバルの文の区画と予定地がその土地の名前になる（§21.2）', () => {
    expect(rivalBoughtLine('station', false, 'sea')).toBe(`ライバルの${RIVAL_TEXT.name}が、港のマスを買った。`)
    expect(rivalBoughtLine('vacant', true, 'valley')).toBe(`ライバルの${RIVAL_TEXT.name}が、湯が湧きそうな岩場を先に買った。`)
    // The site event's ID and the land it belongs to give the same line.
    expect(rivalBoughtLine('shops', false, 'new_spring')).toBe(rivalBoughtLine('shops', false, 'valley'))
    expect(rivalOfferLine('shops', 2000, 'sea')).toContain('あなたの魚市場のマスを 2,000万Cr で')
    expect(siteBuybackLine(600, 'sea')).toContain('新しい航路の港になる砂浜は')
  })

  test('大型店の活気の理由は、海では船会社の倉庫、谷では湯治の宿になる（§21.3）', () => {
    const steps = [{ reason: 'bigStore', amount: 5 }]
    expect(vigorLine(30, 35, steps)).toBe('町の活気 30 → 35（大型店の開業 +5）')
    expect(vigorLine(30, 35, steps, 'sea')).toBe('町の活気 30 → 35（船会社の倉庫 +5）')
    expect(vigorLine(30, 40, [{ reason: 'newSpring', amount: 10 }], 'valley')).toBe('町の活気 30 → 40（新しい湯 +10）')
  })

  test('町の活気の1行は、前後の値と理由ごとの増減を出し、0の理由は省く（§20.2.1）', () => {
    const steps = [
      { reason: 'ownShops', amount: 2 },
      { reason: 'keptBuildings', amount: 3 },
      { reason: 'epidemic', amount: 0 },
      { reason: 'neglected', amount: -1 },
      { reason: 'rival', amount: 1 },
    ]
    expect(vigorLine(30, 35, steps)).toBe('町の活気 30 → 35（あなたの店 +2、手入れされた建物 +3、放っておかれた建物 −1、ライバルも町を育てる +1）')
    expect(vigorLine(30, 30, [])).toBe('')
  })

  test('活気の段階：0〜19 寂れている、20〜44 落ち着いている、45〜69 にぎわっている、70〜100 活気にあふれる（§20.2.1）', () => {
    expect([0, 19, 20, 44, 45, 69, 70, 100].map(vigorStage)).toEqual([
      '寂れている',
      '寂れている',
      '落ち着いている',
      '落ち着いている',
      'にぎわっている',
      'にぎわっている',
      '活気にあふれる',
      '活気にあふれる',
    ])
  })

  test('ライバルの肩書きは年とともに変わる：40 歳未満は若社長、65 歳未満は社長、その後は会長', () => {
    expect([34, 39, 40, 64, 65].map(rivalJob)).toEqual(['不動産屋の若社長', '不動産屋の若社長', '不動産屋の社長', '不動産屋の社長', '不動産屋の会長'])
  })

    test('相手の夢は型で中身が変わる：地元は店、挑戦は会社、安定は畑（§20.4.1）', () => {
    expect(PARTNER_DREAM_BODY.local).toContain('店')
    expect(PARTNER_DREAM_BODY.venture).toContain('会社')
    expect(PARTNER_DREAM_BODY.steady).toContain('畑')
  })

  test('子どもの名前は重ならず、出会う人やライバルの名前とも重ならない（§20.4.3）', () => {
    const names = CHILD_NAMES.map((c) => c.name)
    const others = [...Object.values(PEOPLE).map((p) => p.name), RIVAL_TEXT.name]
    expect(new Set(names).size).toBe(names.length)
    expect(names.filter((n) => others.includes(n))).toEqual([])
    expect(CHILD_NAMES.some((c) => c.gender === 'man')).toBe(true)
    expect(CHILD_NAMES.some((c) => c.gender === 'woman')).toBe(true)
  })

  test('残したもの：店を手伝う子がいれば継いだと語り、マス・店・家族の数を1行にまとめる（§20.4.4）', () => {
    const lines = legacyLines({
      heir: { name: 'ミナ', gender: 'woman', shopId: 'diner', district: 'station' },
      tiles: 5,
      shops: 2,
      children: 2,
      grandchildren: 1,
    })
    expect(lines).toEqual(['娘のミナが、駅前の小さな食堂を継いだ。', '残したもの：町のマス 5、店 2 軒、子ども 2 人、孫 1 人'])
  })

  test('残したものが何もなければ、行を出さない', () => {
    expect(legacyLines({ tiles: 0, shops: 0, children: 0, grandchildren: 0 })).toEqual([])
  })
})
