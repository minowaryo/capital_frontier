import { describe, expect, test } from 'vitest'
import { LAND_TEXT, OTHER_LAND_PEOPLE, otherLandNewsLine } from '../src/data/landText.ts'
import { CHILD_NAMES, RIVAL_TEXT } from '../src/data/pathsText.ts'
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

  test('ほかの土地の人の名前は、出会う人・ライバル・子どもの名前と重ならない（§21.4）', () => {
    const names = Object.values(OTHER_LAND_PEOPLE).map((p) => p.name)
    const others = [...Object.values(PEOPLE).map((p) => p.name), RIVAL_TEXT.name, ...CHILD_NAMES.map((c) => c.name)]
    expect(new Set(names).size).toBe(names.length)
    expect(names.filter((n) => others.includes(n))).toEqual([])
  })
})
