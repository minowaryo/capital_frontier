import type { DecisionKind, LifeEventId } from '../engine/types.ts'

/**
 * Picture for each life event (art-direction, life-system-framework §6). Pictures are reused across
 * related events; events without a line show no picture.
 */
const BY_EVENT: Partial<Record<LifeEventId, string>> = {
  illness: 'life-illness',
  accident: 'life-accident',
  inherit: 'life-inherit',
  big_inherit: 'life-inherit',
  side_hit: 'life-side-hit',
  mega_hit: 'life-side-hit',
  mentor: 'life-mentor',
  meet: 'life-meet',
  move_in: 'life-move-in',
  care: 'life-care',
  startup_invite: 'life-startup',
  shop_offer: 'life-shop',
  regulars: 'life-shop',
  competitor: 'life-shop',
  home_deal: 'life-home',
  bonus: 'stage-30s',
  workplace: 'stage-30s',
}

const ALT: Record<string, string> = {
  'life-illness': '病室の窓辺と、椅子に掛けたからし色のストール',
  'life-accident': '窓辺に立てかけた松葉杖と、からし色のマフラー',
  'life-inherit': '無地の封筒と古い鍵を持つ手元',
  'life-side-hit': '夜の机で副業の仕事をする手元',
  'life-mentor': '明るい工房の扉の前に立つ後ろ姿',
  'life-meet': '窓辺のカフェの卓に並ぶ二つのカップ',
  'life-move-in': '夜の食卓に湯気の立つカップが二つ',
  'life-care': '毛布の上で重ねた二つの手',
  'life-startup': '朝の空き事務所に立つ後ろ姿',
  'life-shop': '朝、小さな店のシャッターを上げる後ろ姿',
  'life-home': '新しい家の扉の前で鍵を持つ手元',
  'stage-30s': '仕事場の机に向かう後ろ姿',
}

/** Picture for a pending decision, or null. Job offers reuse the invitation picture. */
export function decisionImage(kind: DecisionKind, eventId?: LifeEventId): { src: string; alt: string } | null {
  const id = kind === 'event' && eventId ? BY_EVENT[eventId] : kind === 'offer' ? 'life-mentor' : undefined
  return id ? { src: `/images/${id}.webp`, alt: ALT[id] } : null
}
