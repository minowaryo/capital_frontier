// The same-year rival who chases the player's dream (rules §23). Values mirror rules.md; change the doc first.

/** The childhood friend born the same year in the same town (rules §23.1). Distinct from PEOPLE, the town rival and children. */
export const DREAM_RIVAL_NAME = 'マコト'

/** Chance the rival stops at each gate, drawn in gate order (rules §23.1). */
export const RIVAL_STOP_CHANCE = [0.15, 0.35, 0.45] as const

/** Ages the rival may pass each gate at, on the 3-year grid and within the gate's deadline (rules §23.1). */
export const RIVAL_GATE_AGES: readonly (readonly number[])[] = [
  [26, 29, 32, 35, 38, 41],
  [44, 47, 50, 53, 56, 59],
  [62, 65, 68, 71, 74, 77, 80],
]

/** Years the rival's plan for a gate slips when the player passes it first (rules §23.3). */
export const RIVAL_SETBACK_YEARS = 3
