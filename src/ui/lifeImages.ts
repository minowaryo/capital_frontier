import type { DecisionKind, EventId, LifeEventId, TurnReport } from '../engine/types.ts'

/**
 * Picture for each life event (art-direction, life-system-framework §6). Pictures are reused across
 * related events; events without a line show no picture.
 */
const BY_EVENT: Partial<Record<LifeEventId, string>> = {
  illness: 'life-illness',
  accident: 'life-accident',
  inherit: 'life-inherit',
  side_hit: 'life-side-hit',
  mentor: 'life-mentor',
  meet: 'life-meet',
  move_in: 'life-move-in',
  care: 'life-care',
  startup_invite: 'life-startup',
  home_deal: 'life-home',
  // Their own pictures since playtest #4 (P4-7: 「画像でバーンと出てほしい」).
  regulars: 'life-regulars',
  competitor: 'life-competitor',
  shop_offer: 'life-shop-offer',
  mega_hit: 'life-mega-hit',
  bonus: 'life-bonus',
  workplace: 'life-workplace',
  scam: 'life-scam',
  burnout: 'life-burnout',
  big_inherit: 'life-big-inherit',
  // Everyday small events (rules §15.7.6).
  reunion: 'life-reunion',
  checkup_flag: 'life-checkup-flag',
  local_role: 'life-local-role',
  hobby_club: 'life-hobby-club',
  child: 'life-child',
  child_path: 'life-child-path',
  grandchild: 'life-grandchild',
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
  'life-regulars': '常連客の席に一品を置く手元',
  'life-competitor': '小さな店の前から見た、向かいの大きな新しい店',
  'life-shop-offer': '年季の入った店主の手から、店の鍵を受け取る手元',
  'life-mega-hit': '大きな会社の応接室で、契約書の前に置いた手元',
  'life-bonus': '夕方の職場の机で封筒を開ける手元',
  'life-workplace': '職場の机に向かう後ろ姿と、離れて話す同僚たちの影',
  'life-scam': 'カフェの卓で、派手な時計の手が差し出す投資の冊子',
  'life-burnout': '夜明けの暗い部屋で、ベッドの端に座る後ろ姿',
  'life-big-inherit': '古い大きな屋敷の門の前に立つ後ろ姿',
  'life-reunion': '旅館の宴会場の入口で、懐かしい顔ぶれの輪に向かう後ろ姿',
  'life-checkup-flag': '健診の結果の紙を手に、台所の卓に座る手元',
  'life-local-role': '法被姿で町の祭りの準備を手伝う後ろ姿',
  'life-hobby-club': '川辺で趣味の会の仲間と並んで釣り糸を垂れる後ろ姿',
  'life-child': '小さな子どもの手を握る、主人公の手元',
  'life-child-path': '旅立つ若者を、駅のホームで見送る後ろ姿',
  'life-grandchild': '生まれたばかりの孫を腕に抱く、年を重ねた手元',
}

/** Picture for a pending decision, or null. Job offers reuse the invitation picture. */
export function decisionImage(kind: DecisionKind, eventId?: LifeEventId): { src: string; alt: string } | null {
  const id = kind === 'event' && eventId ? BY_EVENT[eventId] : kind === 'offer' ? 'life-mentor' : undefined
  return id ? { src: `/images/${id}.webp`, alt: ALT[id] } : null
}

/** Picture for a town event's outcome (rules §16.6), keyed by `eventId:outcomeIndex`; outcomes that change nothing have none. */
const TOWN_OUTCOME: Partial<Record<`${EventId}:${number}`, { id: string; alt: string }>> = {
  'new_station:0': { id: 'townev-station', alt: '町の外れに開業した新しい駅と、集まる人々' },
  'big_store:0': { id: 'townev-big-store', alt: '駅前に開業した大型店と、そちらへ流れる人の波' },
  'big_store:1': { id: 'townev-street-united', alt: '大型店の計画が撤回され、提灯の下でにぎわう商店街' },
  'lumistone:0': { id: 'townev-lumistone', alt: '工場の区画の古い坑道から運び出される、淡く光る石' },
}

export function townEventImage(eventId: EventId, outcomeIndex: number): { src: string; alt: string } | null {
  const hit = TOWN_OUTCOME[`${eventId}:${outcomeIndex}`]
  return hit ? { src: `/images/${hit.id}.webp`, alt: hit.alt } : null
}

/** Town events of this report that land with a picture (rules §16.6, P4-7 (3)); outcomes that change nothing have none. */
export function townRevealEvents(report: TurnReport | null): TurnReport['town']['events'] {
  return (report?.town.events ?? []).filter((e) => townEventImage(e.eventId, e.outcomeIndex) !== null)
}
