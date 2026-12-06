import {
  BONDS_HIGH,
  BONDS_LOW,
  HEALTH_GOOD,
  HEALTH_WEAK,
  HEALTH_ILLNESS_WEIGHT,
  PURPOSE_HIGH,
  PURPOSE_LOW,
  type DriftWhen,
} from '../data/pillars.ts'
import type { PillarId, Pillars } from '../engine/types.ts'

/** The pillar names are f1's wording (src/data/pillarText.ts); re-exported for the screens. */
export { PILLAR_NAME } from '../data/pillarText.ts'

/**
 * Why a pillar moved in a time advance (rules §17.2), in the player's words.
 * 'always' and 'devoted' are named here as well so this file builds before and after 74 adds them (353cd29).
 */
export const DRIFT_TEXT: Record<DriftWhen | 'always' | 'devoted', string> = {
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
