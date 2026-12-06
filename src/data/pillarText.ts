// Wording for the four pillars (rules §17.5). Strings only: f1 edits this file; bands are 74's (pillars.ts).
import type { PillarId } from '../engine/types.ts'
import { PILLAR_TITLE_MINS } from './pillars.ts'

/** One title per band of PILLAR_TITLE_MINS, highest band first. */
type Titles = readonly [string, string, string, string]

export const PILLAR_NAME: Record<PillarId, string> = {
  health: '健康',
  purpose: 'やりがい',
  bonds: 'つながり',
}

export const PILLAR_TITLES: Record<PillarId, Titles> = {
  health: ['生涯すこやか', '元気に歩いた', '体と相談しながら', '無理を重ねた'],
  purpose: ['打ち込める道を見つけた', '手応えのある日々', '淡々と務めた', '探し続けた人生'],
  bonds: ['人に囲まれて', '温かい縁に恵まれた', '少ない縁を大切に', 'ひとりの時間が長かった'],
}

/** The title for a life-long average of a pillar (0-100). */
export function pillarTitle(pillar: PillarId, average: number): string {
  const band = PILLAR_TITLE_MINS.findIndex((min) => average >= min)
  return PILLAR_TITLES[pillar][band === -1 ? PILLAR_TITLE_MINS.length - 1 : band]
}
