import { describe, expect, test } from 'vitest'
import { pillarTitle } from '../src/data/pillarText.ts'

// rules §17.5: averages of 75+ / 55+ / 35+ / below 35 give four titles.
describe('4本柱の称号（rules §17.5）', () => {
  test('平均75以上・55以上・35以上・35未満で4段の称号になる', () => {
    expect(pillarTitle('health', 75)).toBe('生涯すこやか')
    expect(pillarTitle('health', 74)).toBe('元気に歩いた')
    expect(pillarTitle('purpose', 55)).toBe('手応えのある日々')
    expect(pillarTitle('purpose', 54)).toBe('淡々と務めた')
    expect(pillarTitle('bonds', 35)).toBe('少ない縁を大切に')
    expect(pillarTitle('bonds', 34)).toBe('ひとりの時間が長かった')
  })

  test('0と100の端でも称号が決まる', () => {
    expect(pillarTitle('bonds', 100)).toBe('人に囲まれて')
    expect(pillarTitle('health', 0)).toBe('無理を重ねた')
  })
})

test('称号の数は段の数と同じ', async () => {
  const { PILLAR_TITLES } = await import('../src/data/pillarText.ts')
  const { PILLAR_TITLE_MINS } = await import('../src/data/pillars.ts')
  for (const titles of Object.values(PILLAR_TITLES)) expect(titles).toHaveLength(PILLAR_TITLE_MINS.length)
})
