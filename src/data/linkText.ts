// Wording for flags and links (rules §15.12). Strings only: f1 edits this file; keys and shapes are 74's.
import type { FlagId, LifeEventId } from '../engine/types.ts'

/** Flag names for the result screen's lines. */
export const FLAG_TEXT: Record<FlagId, { name: string }> = {
  mentored: { name: '師に学んだ' },
  side_buzz: { name: '副業が話題になった' },
  shopkeeper: { name: '店を営んだ' },
  sharp_eye: { name: 'うまい話を見抜いた' },
  cared: { name: '親の介護を担った' },
  local_roots: { name: '地方に根を下ろした' },
  city_network: { name: '都心で人とつながった' },
  angel: { name: '出資が大きく実った' },
  partnered: { name: '大切な人と暮らし始めた' },
  fit: { name: '運動を続けた' },
  met: { name: '大切な人と出会った' },
  checked: { name: '健診を受けた' },
}

/** A line added to an event's body when a flag made it happen, keyed `eventId:flagId`. */
export const LINK_BODY_TEXT: Partial<Record<`${LifeEventId}:${FlagId}`, string>> = {
  'side_hit:mentored': '師の教えが生きた。',
  'startup_invite:mentored': '師のもとで一緒に学んだ仲間だ。',
  'startup_invite:city_network': '都心で知り合った仲間からの話だ。',
  'mentor:city_network': '都心で広げた縁が、この出会いを運んできた。',
  'regulars:shopkeeper': '店の評判を聞いて、遠くから通ってくれるらしい。',
  'inherit:cared': '親の世話を続けたあなたへのお礼に、と書き添えられていた。',
  'shop_offer:shopkeeper': '店を切り盛りした経験を買われたらしい。',
  'shop_offer:local_roots': '長く住んだ町の、顔なじみからの話だ。',
  'home_deal:local_roots': '長く住んだ町の、顔なじみからの話だ。',
  'mega_hit:side_buzz': '話題になった副業が、大手の目に留まった。',
  'startup_invite:angel': '前の出資が実ったと聞いて、声をかけてきたらしい。',
  'move_in:met': '出会ったあの日から、季節がいくつも巡った。',
  'illness:checked': '健診で早く見つかったので、治療の費用は半分ですみそうだ。',
}
