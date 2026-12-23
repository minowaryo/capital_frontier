import { describe, expect, test } from 'vitest'
import { LAND_TEXT, OTHER_LAND_PEOPLE, otherLandNewsLine } from '../src/data/landText.ts'
import { CHILDREN } from '../src/data/family.ts'
import { RIVAL_TEXT } from '../src/data/pathsText.ts'
import { DREAM_RIVAL_NAME } from '../src/data/rival.ts'
import { PEOPLE } from '../src/data/people.ts'
import { DISTRICTS } from '../src/data/town.ts'

describe('生まれの土地の文面（rules §21）', () => {
  test('町の土地の区画の名前は今の町と同じ（町に生まれた人生は今の版と同じ。§21.5）', () => {
    for (const [id, name] of Object.entries(LAND_TEXT.town.districts)) {
      expect(name).toBe(DISTRICTS[id as keyof typeof DISTRICTS].name)
    }
  })

  test('どの土地も、区画の名前は 6 つとも違う（§21.2）', () => {
    for (const land of Object.values(LAND_TEXT)) {
      const names = Object.values(land.districts)
      expect(new Set(names).size).toBe(6)
    }
  })

  test('開始画面の 1 日は 3 行（§21.1）', () => {
    for (const land of Object.values(LAND_TEXT)) {
      expect(land.day).toHaveLength(3)
      expect(land.day.every((line) => line.length > 0)).toBe(true)
    }
  })

  test('ほかの土地のニュースは、出来事と、店の客足への効きを 1 行で言う（§21.4）', () => {
    expect(otherLandNewsLine('new_route')).toBe('港に新しい航路が開いた。人と物が行き来し、次の3年は店の客足が少し増えそうだ')
  })

  test('ほかの土地の人の名前は、出会う人・ライバル・マコト・子どもの名前と重ならない（§21.4）', () => {
    const names = Object.values(OTHER_LAND_PEOPLE).map((p) => p.name)
    const others = [...Object.values(PEOPLE).map((p) => p.name), RIVAL_TEXT.name, DREAM_RIVAL_NAME, ...CHILDREN.map((c) => c.name)]
    expect(new Set(names).size).toBe(names.length)
    expect(names.filter((n) => others.includes(n))).toEqual([])
  })
})

// rules §21.3: the placements follow the world industries under the land's names; only the town counts them in 株.
test('お金の置き場所の数え方は、町は株、海と谷は口と持ち分で呼ぶ', async () => {
  const { LAND_TEXT } = await import('../src/data/landText.ts')
  expect(LAND_TEXT.town.stake).toEqual({ unit: '株', price: '株価', word: '株' })
  for (const land of ['sea', 'valley'] as const) {
    expect(LAND_TEXT[land].stake.unit).toBe('口')
    expect(Object.values(LAND_TEXT[land].placements).every((p) => !p.name.includes('株'))).toBe(true)
  }
})
