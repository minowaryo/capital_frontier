// Wording for flags and links (rules §15.12). Strings only: f1 edits this file; keys and shapes are 74's.
import type { FlagId, LifeEventId } from '../engine/types.ts'

/** Flag names for the result screen's lines. */
export const FLAG_TEXT: Record<FlagId, { name: string }> = {
  mentored: { name: '師に学んだ' },
  side_buzz: { name: '副業が話題になった' },
  shopkeeper: { name: '店を営んだ' },
  sharp_eye: { name: 'うまい話を見抜いた' },
  cared: { name: '親を看た' },
  local_roots: { name: '地方に根を下ろした' },
  city_network: { name: '都心で人とつながった' },
  angel: { name: '出資が大きく実った' },
  partnered: { name: '誰かと暮らしている' },
  fit: { name: '運動を続けた' },
}

/** A line added to an event's body when a flag made it happen, keyed `eventId:flagId`. */
export const LINK_BODY_TEXT: Partial<Record<`${LifeEventId}:${FlagId}`, string>> = {
  'side_hit:mentored': '師の教えが生きた。',
  'inherit:cared': '親の世話をしてくれたお礼に、と。',
  'shop_offer:shopkeeper': '店を営んだ経験を聞きつけて、声がかかった。',
  'shop_offer:local_roots': '地元の人から話が来た。',
  'home_deal:local_roots': '地元の人から話が来た。',
  'mega_hit:side_buzz': '話題になった副業が、大手の目に留まった。',
  'startup_invite:angel': '前の出資の成功を聞いて、声がかかった。',
}
