// People the player can meet, and what each partner type does (rules §19). Values mirror rules.md; change the doc first.
// Names, jobs and values are wording (f1); the age is the one drawn in the picture (bd, scripts/images.json).
import type { Gender, LifeEventId, PartnerType, PersonId } from '../engine/types.ts'

export interface PersonDef {
  name: string
  /** Age drawn in the picture; the shown age follows the player (see `personAge` in the engine). */
  age: number
  gender: Gender
  type: PartnerType
  job: string
  /** What the person values: shown before choosing instead of the type (rules §19.2). */
  values: string
  /** Image id: /images/<image>.webp */
  image: string
}

export const PEOPLE: Record<PersonId, PersonDef> = {
  sou: { name: 'ソウ', age: 29, gender: 'man', type: 'local', job: '食堂の跡取り', values: '「この町が好きなんだ。ずっとここで暮らしたい」', image: 'person-sou' },
  towa: { name: 'トワ', age: 30, gender: 'woman', type: 'local', job: '大工', values: '「手を動かして、あとに残るものを作りたい」', image: 'person-towa' },
  rena: { name: 'レナ', age: 31, gender: 'woman', type: 'venture', job: 'エンジニア', values: '「いつか自分の会社を作るのが夢なの」', image: 'person-rena' },
  yuuri: { name: 'ユウリ', age: 29, gender: 'man', type: 'venture', job: '記者', values: '「知らない場所に行くと、生きてるって感じる」', image: 'person-yuuri' },
  saku: { name: 'サク', age: 27, gender: 'man', type: 'steady', job: '看護師', values: '「毎日がちゃんと続くのが、いちばんいい」', image: 'person-saku' },
  kanae: { name: 'カナエ', age: 33, gender: 'woman', type: 'steady', job: '役所勤め', values: '「穏やかな家で、おいしいごはんを作りたい」', image: 'person-kanae' },
  gen: { name: 'ゲン', age: 35, gender: 'man', type: 'local', job: '農家の三代目', values: '「季節ごとに畑の色が変わるのが好きでね」', image: 'person-gen' },
  ayame: { name: 'アヤメ', age: 28, gender: 'woman', type: 'local', job: '花屋', values: '「顔なじみに囲まれて暮らすのがいい」', image: 'person-ayame' },
  kaito: { name: 'カイト', age: 32, gender: 'man', type: 'venture', job: '料理人', values: '「いつか自分の店を、海の向こうにも出したい」', image: 'person-kaito' },
  sena: { name: 'セナ', age: 30, gender: 'woman', type: 'venture', job: '研究者', values: '「まだ誰も知らないことを確かめたい」', image: 'person-sena' },
  nobu: { name: 'ノブ', age: 38, gender: 'man', type: 'steady', job: '学校の先生', values: '「ちゃんと貯めて、家族を守りたい」', image: 'person-nobu' },
  mio: { name: 'ミオ', age: 28, gender: 'woman', type: 'steady', job: 'バスの運転手', values: '「同じ道を毎日走るのが好き。安心するんだ」', image: 'person-mio' },
}

export const PERSON_IDS = Object.keys(PEOPLE) as PersonId[]

/** Shown age = the player's age + (the age in the picture − PERSON_AGE_BASE), at least PERSON_AGE_MIN (rules §19.3). */
export const PERSON_AGE_BASE = 29
export const PERSON_AGE_MIN = 20

/** Candidates are offered one per type, in this order (rules §19.2). */
export const PARTNER_TYPE_IDS: readonly PartnerType[] = ['local', 'venture', 'steady']

export interface PartnerTypeDef {
  /** Partner's annual income when living together, floored to tens (rules §19.3, replaces §15.7.3). */
  incomeMin: number
  incomeMax: number
  /** Life event weights while dating or living together (multiplied with the others). */
  eventWeights: Partial<Record<LifeEventId, number>>
  /** Multiplier on the cash costs of an illness. */
  illnessCost: number
}

export const PARTNER_TYPES: Record<PartnerType, PartnerTypeDef> = {
  local: { incomeMin: 150, incomeMax: 300, eventWeights: { shop_offer: 1.5, home_deal: 1.5 }, illnessCost: 1 },
  venture: { incomeMin: 100, incomeMax: 500, eventWeights: { startup_invite: 1.5, mega_hit: 1.2, side_hit: 1.2 }, illnessCost: 1 },
  steady: { incomeMin: 250, incomeMax: 350, eventWeights: { illness: 0.8 }, illnessCost: 0.8 },
}
