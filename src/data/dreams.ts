// Life dreams (rules §22): one goal for the life, chosen at 20 from three offers, with three gates by age.
import type { DreamId, OriginId } from '../engine/types.ts'

export const DREAM_IDS: readonly DreamId[] = ['shopkeeper', 'landlord', 'family', 'career', 'investor', 'freedom']

/** How many dreams are offered at 20 (rules §22.1). */
export const DREAM_OFFERS = 3

/** The three gates' last ages (rules §22.2): young, prime, late life. On the 3-year grid from 20. */
export const DREAM_DEADLINES = [41, 59, 80] as const

/** What a gate asks of the life; the engine checks it against the state (rules §22.2). */
export type DreamNeed =
  | { kind: 'shops'; count: number }
  /** A shop whose reputation reached its kind's top (the 'shop_fame' milestone, rules §12.3). */
  | { kind: 'shopFame' }
  | { kind: 'tiles'; count: number }
  | { kind: 'townFigure' }
  | { kind: 'living' }
  | { kind: 'children'; count: number }
  | { kind: 'grandchildren'; count: number }
  | { kind: 'rank'; rank: number }
  /** Caught rising waves and dodged falling ones: holding every industry catches every rise but dodges nothing. */
  | { kind: 'wavesRead'; caught: number; dodged: number }
  /** (caught + dodged) / all waves, once at least `waves` waves have come (rules §12.4's prediction axis). */
  | { kind: 'waveRate'; min: number; waves: number }
  | { kind: 'netWorth'; amount: number }
  /** From `age` on (any time advance at or after it), health and purpose both at least these. */
  | { kind: 'wellFrom'; age: number; health: number; purpose: number }

export interface DreamDef {
  name: string
  /** One line on the intro card: the life this dream is. */
  pitch: string
  /** Gate texts, in order; each is due by DREAM_DEADLINES at the same index. */
  gates: readonly [DreamGate, DreamGate, DreamGate]
}

export interface DreamGate {
  text: string
  need: DreamNeed
}

export const DREAMS: Record<DreamId, DreamDef> = {
  shopkeeper: {
    name: '町一番の店',
    pitch: '自分の店を持ち、評判を育て、店を3軒にする',
    gates: [
      { text: '自分の店を開く', need: { kind: 'shops', count: 1 } },
      { text: '店の評判を上限まで育てる', need: { kind: 'shopFame' } },
      { text: '店を 3 軒にする', need: { kind: 'shops', count: 3 } },
    ],
  },
  landlord: {
    name: '町の顔役',
    pitch: '町のマスを集め、町を育て、顔役と呼ばれる',
    gates: [
      { text: '町のマスを 4 つ持つ', need: { kind: 'tiles', count: 4 } },
      { text: '町のマスを 8 つ持つ', need: { kind: 'tiles', count: 8 } },
      { text: '町の顔役になる（マス 8・活気 70）', need: { kind: 'townFigure' } },
    ],
  },
  family: {
    name: 'にぎやかな家族',
    pitch: '誰かと暮らし、子を迎え、孫の顔を見る',
    gates: [
      { text: '誰かと一緒に暮らす', need: { kind: 'living' } },
      { text: '子どもを 2 人迎える', need: { kind: 'children', count: 2 } },
      { text: '孫が生まれる', need: { kind: 'grandchildren', count: 1 } },
    ],
  },
  career: {
    name: '出世の道',
    pitch: '仕事で上へ。主任、課長、そして部長へ',
    gates: [
      { text: '主任になる', need: { kind: 'rank', rank: 1 } },
      { text: '課長になる', need: { kind: 'rank', rank: 2 } },
      { text: '部長になる', need: { kind: 'rank', rank: 3 } },
    ],
  },
  investor: {
    name: '相場で身を立てる',
    pitch: '前兆を読んで波に乗り、大きな財を築く',
    gates: [
      { text: '上げの波に乗る（1 回）', need: { kind: 'wavesRead', caught: 1, dodged: 0 } },
      { text: '波の読みを 6 割にする（波 5 回以上）', need: { kind: 'waveRate', min: 0.6, waves: 5 } },
      { text: '純資産 10,000 万Cr にする', need: { kind: 'netWorth', amount: 10000 } },
    ],
  },
  freedom: {
    name: '自由な暮らし',
    pitch: 'お金に追われない蓄えを作り、元気に好きに生きる',
    gates: [
      { text: '純資産 4,000 万Cr にする', need: { kind: 'netWorth', amount: 4000 } },
      { text: '純資産 8,000 万Cr にする', need: { kind: 'netWorth', amount: 8000 } },
      { text: '74 歳を過ぎて健康 75・やりがい 80 以上', need: { kind: 'wellFrom', age: 74, health: 75, purpose: 80 } },
    ],
  },
}

/** The dream a birth leans to; it is always among the offers (rules §22.1). */
export const ORIGIN_DREAM: Record<OriginId, DreamId> = {
  wealthy: 'investor',
  middle: 'career',
  modest: 'shopkeeper',
}
