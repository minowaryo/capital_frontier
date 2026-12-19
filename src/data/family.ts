// People and family (rules §20.4): children, marriage, grandchildren. Values are provisional (77 decides).

/** Children's names; the event's amount roll picks one (rules §20.4.3). `word` is how the result screen calls them. */
export const CHILDREN: readonly { name: string; word: '娘' | '息子' }[] = [
  { name: 'ミナ', word: '娘' },
  { name: 'ハル', word: '息子' },
  { name: 'ユイ', word: '娘' },
  { name: 'ソウタ', word: '息子' },
  { name: 'アオイ', word: '娘' },
  { name: 'レン', word: '息子' },
  { name: 'サキ', word: '娘' },
  { name: 'カイ', word: '息子' },
]

/** Children a life may have. */
export const CHILDREN_MAX = 3
/** The child event comes while the player is this old. */
export const CHILD_AGE_MIN = 25
export const CHILD_AGE_MAX = 45
/** A child is grown (and chooses a path) at this age. */
export const CHILD_GROWN_AGE = 20
/** Living cost added per child under CHILD_GROWN_AGE, on top of the partner's ×1.5 (rules §15.7.3). */
export const CHILD_LIVING_SHARE = 0.25
/** The ability a child helping in the shop works with (no pay). */
export const CHILD_SHOP_SKILL = 4
/** The grandchild event comes from this age, with a grown child. */
export const GRANDCHILD_AGE_MIN = 55

/** Marriage (rules §20.4.2): partner turns needed, the ceremony's cost and the bonds it brings. */
export const MARRY_PARTNER_TURNS = 2
export const MARRY_COST = 300
export const MARRY_BONDS = 15
