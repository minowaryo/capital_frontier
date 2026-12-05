// Links between choices and later life events (rules §15.12). Values mirror rules.md; change the doc first.
import type { FlagId, LifeEventId } from '../engine/types.ts'

/** Flags raised by a life event choice, keyed `eventId:optionId`. */
export const OPTION_FLAGS: Partial<Record<string, FlagId>> = {
  'mentor:change': 'mentored',
  'side_hit:continue': 'side_buzz',
  'shop_offer:take_over': 'shopkeeper',
  'scam:expose': 'sharp_eye',
  'care:self': 'cared',
  'care:share': 'cared',
  'meet:date': 'met',
}

/** What a flag needs to apply to an event, beyond being active. */
export type LinkCondition = 'shopReputation15'

export interface LinkWeight {
  flag: FlagId
  eventId: LifeEventId
  multiplier: number
  when?: LinkCondition
}

/** Event weight multipliers from active flags (rules §15.12). */
export const LINK_WEIGHTS: readonly LinkWeight[] = [
  { flag: 'mentored', eventId: 'side_hit', multiplier: 2 },
  { flag: 'mentored', eventId: 'startup_invite', multiplier: 2 },
  { flag: 'side_buzz', eventId: 'mega_hit', multiplier: 3 },
  { flag: 'shopkeeper', eventId: 'regulars', multiplier: 2, when: 'shopReputation15' },
  { flag: 'shopkeeper', eventId: 'shop_offer', multiplier: 2 },
  { flag: 'cared', eventId: 'inherit', multiplier: 2 },
  { flag: 'local_roots', eventId: 'home_deal', multiplier: 2 },
  { flag: 'local_roots', eventId: 'shop_offer', multiplier: 2 },
  { flag: 'city_network', eventId: 'startup_invite', multiplier: 1.5 },
  { flag: 'city_network', eventId: 'mentor', multiplier: 1.5 },
  { flag: 'angel', eventId: 'startup_invite', multiplier: 2 },
  // A line only: meeting is where moving in starts; the weight does not change (backlog F-2).
  { flag: 'met', eventId: 'move_in', multiplier: 1 },
]

/** Links that are lines only and not weights: an illness during a checkup (rules §15.12, backlog F-2). */
export const LINE_ONLY_LINKS: readonly { flag: FlagId; eventId: LifeEventId }[] = [{ flag: 'checked', eventId: 'illness' }]

/** Time advances in a region before local_roots (rural) or city_network (city) is raised. */
export const REGION_FLAG_TURNS = 2
/** Consecutive time advances of exercise that raise fit. */
export const FIT_TURNS = 2
/** After a lasting habit ends: illness weight × this for FIT_AFTER_TURNS advances. */
export const FIT_ILLNESS_WEIGHT = 0.8
export const FIT_AFTER_TURNS = 2
/** After exposing a scam: offer chance × this for SHARP_EYE_TURNS advances. */
export const SHARP_EYE_OFFER_MULTIPLIER = 1.5
export const SHARP_EYE_TURNS = 2
/** Network gained when a startup stake returns ×6. */
export const ANGEL_NETWORK_BONUS = 10
/** Move cost multiplier while living with a partner. */
export const PARTNERED_MOVE_COST = 1.5
