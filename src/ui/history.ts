import type { GameState } from '../engine/types.ts'

/**
 * The historical era the player lives in, named from what has happened (world-history-timeline §1, §3.3):
 * today is 「ゆらぎの時代」; once a permanent shift starts, the latest one names the era.
 * Derived from `state.eras` only; future eras are never shown in advance.
 */
export interface HistoryEra {
  name: string
  /** Town picture of this era (art-direction §8.3). */
  image: { src: string; alt: string }
}

const NOW: HistoryEra = { name: 'ゆらぎの時代', image: { src: '/images/town-e7.webp', alt: '今の町（ゆらぎの時代）' } }

const BY_SHIFT: Record<string, HistoryEra> = {
  ai_spread: { name: '知能の時代', image: { src: '/images/town-e8.webp', alt: '知能の時代の町' } },
  aging: { name: '折り返しの時代', image: { src: '/images/town-e10.webp', alt: '静かに成熟した町' } },
}

/** The era as of `age` (defaults to now). */
export function historyEra(game: GameState, age: number = game.age): HistoryEra {
  const started = game.eras.filter((e) => e.kind === 'shift' && e.startAge <= age && BY_SHIFT[e.id])
  const latest = started.at(-1)
  return latest ? BY_SHIFT[latest.id] : NOW
}

/** Life-stage picture shown when a turn ends at this age (life-system-framework §6.2). */
const STAGE: Record<number, { src: string; alt: string; text: string }> = {
  32: { src: '/images/stage-30s.webp', alt: '仕事場の机に向かう後ろ姿', text: '30代。仕事が手になじんできた。' },
  44: { src: '/images/stage-midlife.webp', alt: '坂の途中で街を見下ろす後ろ姿', text: '40代。坂の途中で、ここまでを振り返る。' },
  65: { src: '/images/stage-retire.webp', alt: '片づいた机を後にする後ろ姿', text: '65歳。机を片づけて、勤めを終えた。' },
}

export function stageAt(age: number) {
  return STAGE[age] ?? null
}
