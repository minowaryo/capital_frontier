import {
  BONDS_HIGH,
  BONDS_LOW,
  HEALTH_GOOD,
  HEALTH_WEAK,
  HEALTH_ILLNESS_WEIGHT,
  PURPOSE_HIGH,
  PILLAR_MAX,
  PILLAR_MIN,
  PURPOSE_LOW,
  type DriftWhen,
} from '../data/pillars.ts'
import { LAND_TEXT } from '../data/landText.ts'
import { LIFE_EVENT_TEXT } from '../data/lifeEventText.ts'
import { LIFE_EVENTS } from '../data/lifeEvents.ts'
import type { GameState, PillarId, Pillars } from '../engine/types.ts'

/** The pillar names are f1's wording (src/data/pillarText.ts); re-exported for the screens. */
export { PILLAR_NAME } from '../data/pillarText.ts'

/**
 * Why a pillar moved in a time advance (rules §17.2), in the player's words.
 * The neighbour reasons of rules §16.5 are named ahead of 74's commit so this file builds before and after it.
 * The partner reasons (rules §19.3)
 * They do not name the partner's type (rules §19: the type is not shown before choosing).
 */
export const DRIFT_TEXT: Record<DriftWhen | 'nearFactory' | 'nearOwnShop' | 'townFigure' | 'land', string> = {
  // The land's own lean (rules §21.3); pillarReasons names it with LAND_TEXT[land].pillarReason.
  land: '生まれた土地の暮らし',
  nearFactory: '隣に工場',
  nearOwnShop: '隣に自分の店',
  townFigure: '町の顔役',
  childrenYoung: '子育て',
  childNear: '近くにいる子ども',
  grandchildren: '孫',
  partnerLocal: 'パートナーがつなぐ地元の縁',
  partnerVenture: 'パートナーと夢を語る',
  partnerSteady: 'パートナーとの穏やかな暮らし',
  always: '日々の慣れ',
  devoted: '打ち込むものがある',
  age40: '40歳を過ぎた',
  age60: '60歳を過ぎた',
  overwork: '働きすぎ',
  exercising: '運動の習慣',
  livesFactory: '工場のそばに住む',
  livesQuiet: '静かな所に住む',
  learning: '学び・副業・店',
  promoted: '昇進',
  unemployed: '仕事がない',
  overworkNoPromotion: '働きすぎで報われない',
  retiredIdle: 'することがない',
  livingTogether: '一緒に暮らす',
  dating: '交際中',
  networkTime: '人と過ごした',
  otherwise: '縁の手入れなし',
}

export function driftText(reason: string): string {
  return reason in DRIFT_TEXT ? DRIFT_TEXT[reason as keyof typeof DRIFT_TEXT] : reason
}

export interface PillarEffect {
  text: string
  tone: 'up' | 'down'
}

/** What a pillar's current value does to the rest of the life (rules §17.3): the pillars work on each other. */
export function pillarEffects(id: PillarId, p: Pillars): PillarEffect[] {
  const v = p[id]
  switch (id) {
    case 'health': {
      const out: PillarEffect[] = []
      if (v >= HEALTH_GOOD) out.push({ text: '病気になりにくい', tone: 'up' })
      const weak = HEALTH_ILLNESS_WEIGHT.find((w) => v < w.below)
      if (weak) out.push({ text: weak.below === HEALTH_ILLNESS_WEIGHT[0].below ? '病気にとてもなりやすい' : '病気になりやすい', tone: 'down' })
      if (v < HEALTH_WEAK) out.push({ text: '体がついてこず、仕事の稼ぎが減る', tone: 'down' })
      return out
    }
    case 'purpose':
      if (v >= PURPOSE_HIGH) return [{ text: '打ち込めて、昇進が早まる', tone: 'up' }]
      if (v < PURPOSE_LOW) return [{ text: '燃え尽きることがある', tone: 'down' }]
      return []
    case 'bonds':
      if (v >= BONDS_HIGH) return [{ text: '紹介や誘いが来やすい', tone: 'up' }]
      if (v < BONDS_LOW) return [{ text: '出会いが減る', tone: 'down' }]
      return []
  }
}

export interface PillarReason {
  text: string
  amount: number
}

/**
 * Every reason a pillar moved since the last report, adding up to the shown change (f1 review of 989afe6):
 * the time advance's steps, then the choices of the events met at this age (their option's pillar effect),
 * then whatever is left, which is the 0–100 cut or another choice.
 */
export function pillarReasons(game: GameState, id: PillarId): PillarReason[] {
  const report = game.lastReport
  if (!report) return []
  const out: PillarReason[] = report.pillars.steps.filter((s) => s.pillar === id).map((s) => ({
    // The land's pull reads in its own words: 「浜は皆で働く」 (rules §21.3).
    text: s.reason === 'land' && LAND_TEXT[game.player.land].pillarReason ? LAND_TEXT[game.player.land].pillarReason : driftText(s.reason),
    amount: s.amount,
  }))
  for (const e of game.player.lifeEvents) {
    if (e.age !== game.age || e.optionId === null) continue
    const option = LIFE_EVENTS[e.eventId].options.find((o) => o.id === e.optionId)
    const amount = (option?.effects ?? []).reduce((sum, ef) => (ef.kind === 'pillar' && ef.pillar === id ? sum + ef.amount : sum), 0)
    if (amount === 0) continue
    const text = LIFE_EVENT_TEXT[e.eventId]
    out.push({ text: `${text.title}：${text.options[e.optionId]?.label ?? e.optionId}`, amount })
  }
  const now = game.player.pillars[id]
  const rest = now - report.pillars.before[id] - out.reduce((sum, r) => sum + r.amount, 0)
  if (rest !== 0) out.push({ text: rest < 0 && now === PILLAR_MAX ? '100が上限' : rest > 0 && now === PILLAR_MIN ? '0が下限' : 'ほかに選んだこと', amount: rest })
  return out
}
