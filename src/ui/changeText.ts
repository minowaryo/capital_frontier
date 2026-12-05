import { FLAG_TEXT } from '../data/linkText.ts'
import { SHOPS } from '../data/possessions.ts'
import { INDUSTRIES, JOBS, MILESTONES, SKILLS } from '../data/rules.ts'
import type { Change } from '../engine/changes.ts'
import type { ModifierTarget } from '../engine/types.ts'
import { signedCr } from './format.ts'

/** One chip of the 「ポン」 popup: the words, and whether it is good, bad or neither for the player. */
export interface ChangeChip {
  text: string
  tone: 'up' | 'down' | 'flat'
}

const TARGET: Record<ModifierTarget, string> = { work: '仕事の稼ぎ', study: '学習の経験', side: '副業の稼ぎ' }
const PARTNER: Record<'dating' | 'living', string> = { dating: '交際中', living: '一緒に暮らす' }

const tone = (d: number): ChangeChip['tone'] => (d > 0 ? 'up' : d < 0 ? 'down' : 'flat')
const signed = (d: number) => (d > 0 ? `+${d}` : `−${Math.abs(d)}`)

/** What a choice changed, in the player's words (backlog P3-6). Order follows `stateChanges`. */
export function changeChips(changes: Change[]): ChangeChip[] {
  return changes.map((c): ChangeChip => {
    switch (c.kind) {
      case 'cash':
        return { text: `現金 ${signedCr(c.delta)}`, tone: tone(c.delta) }
      case 'skill':
        return { text: `${SKILLS[c.skill].name} ${signed(c.delta)}`, tone: tone(c.delta) }
      case 'network':
        return { text: `人脈 ${signed(c.delta)}`, tone: tone(c.delta) }
      case 'careerPoints':
        return { text: `昇進の経験 ${signed(c.delta)}`, tone: tone(c.delta) }
      case 'job':
        return { text: `${JOBS[c.from].name} → ${JOBS[c.to].name}`, tone: 'flat' }
      case 'holding':
        return { text: `${INDUSTRIES[c.industryId].name}株 ${signed(c.delta)}株`, tone: 'flat' }
      case 'home':
        return { text: c.owned ? '持ち家を買った' : '持ち家を売った', tone: 'flat' }
      case 'shop':
        return { text: c.to ? `${SHOPS[c.to].name}を開いた` : `${c.from ? SHOPS[c.from].name : '店'}を閉めた`, tone: 'flat' }
      case 'partner':
        return { text: c.to ? `パートナー：${PARTNER[c.to]}` : 'パートナーと別れた', tone: c.to ? 'up' : 'down' }
      case 'modifier':
        return {
          text: `${TARGET[c.target]} ×${c.multiplier}（${c.turns * 3}年）`,
          tone: c.multiplier > 1 ? 'up' : c.multiplier < 1 ? 'down' : 'flat',
        }
      case 'flag':
        return { text: `印：${FLAG_TEXT[c.flag].name}`, tone: 'up' }
      case 'milestone':
        return { text: `達成：${MILESTONES[c.id].name}`, tone: 'up' }
    }
  })
}
