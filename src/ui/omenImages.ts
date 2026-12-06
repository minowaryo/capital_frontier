import type { EventId } from '../engine/types.ts'

/**
 * Which omen-field picture each event uses (docs/design/art-direction.md §8.1).
 * Pictures are per field, not per event, so new events reuse them. Add a line here when an event is added;
 * an event without a line simply shows no picture.
 */
export type OmenField = 'finance' | 'tech' | 'energy' | 'housing' | 'consumer' | 'policy'

const FIELD: Partial<Record<EventId, OmenField>> = {
  rate_hike: 'finance',
  financial_crisis: 'finance',
  ai_boom: 'tech',
  chip_shortage: 'tech',
  new_energy: 'tech',
  resource_crunch: 'energy',
  housing_heat: 'housing',
  infra_plan: 'housing',
  consumer_boom: 'consumer',
  tourism_boom: 'consumer',
  carbon_tax: 'policy',
  trade_dispute: 'policy',
  aging_society: 'policy',
  pandemic: 'policy',
  // Town events (rules §16.6): the station is a development at the edge of town, the store a shopping scene, the ore a mine.
  new_station: 'housing',
  big_store: 'consumer',
  lumistone: 'energy',
}

/** Short alt text per field (the same pictures as scripts/images.json `omen-*`). */
const ALT: Record<OmenField, string> = {
  finance: '金融の街',
  tech: '研究所と工場の街',
  energy: '港と鉱山と発電所',
  housing: '郊外の開発地',
  consumer: '商店街と港町',
  policy: '官庁街と港',
}

/** Picture for an event's omen, or null when it has none. */
export function omenImage(eventId: EventId | undefined): { src: string; alt: string } | null {
  const field = eventId ? FIELD[eventId] : undefined
  return field ? { src: `/images/omen-${field}.webp`, alt: ALT[field] } : null
}
