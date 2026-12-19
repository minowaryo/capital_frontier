// Life event mechanics (possessions spec §7.5). Wording lives in lifeEventText.ts.
import { PARTNER_TYPES } from './people.ts'
import { HOME_DEAL_RATE } from './town.ts'
import { PURPOSE_LOW } from './pillars.ts'
import { SHOP_MAX } from './possessions.ts'
import type { LandId, LifeEventId, LifeEventSize, ModifierTarget, Partner, PillarId, Pillars, Plan, ShopId, Skills } from '../engine/types.ts'

/** Plain facts about the player the engine passes to conditions and amounts. */
export interface EventContext {
  age: number
  /** The land lived in (rules §21.3): the land events come only there. */
  land: LandId
  /** In one of the six company jobs. */
  isCompany: boolean
  plan: Plan
  network: number
  cash: number
  skills: Skills
  /** Living in an owned tile of the town (rules §16.4). */
  hasHome: boolean
  /** Tiles owned (rules §16.3). */
  tiles: number
  hasShop: boolean
  /** Shops run now (rules §20.3). */
  shops: number
  partner: Partner | null
  /** Time advances since the partner status started. */
  partnerTurns: number
  /** People a meeting could offer now (rules §19.2): none means no meeting. */
  meetCandidates: number
  investing: boolean
  /** Price of a residential tile (rules §16.3). */
  homePrice: number
  /** shop_offer's cost: 500 + 50% of the first shopping-street tile not owned; 0 when there is none (rules §16.5.1). */
  shopOfferCost: number
  /** Full-time annual salary in the current job (0 if not employed). */
  annualSalary: number
  /** Annual side-business income under the current plan. */
  sideAnnual: number
  /** Health, purpose and bonds (rules §17). */
  pillars: Pillars
}

export type EventEffect =
  | { kind: 'cash'; amount: number }
  /** factor × the event's amount X (negative to pay). */
  | { kind: 'cashX'; factor: number }
  | { kind: 'xp'; amount: number }
  | { kind: 'network'; amount: number }
  | { kind: 'reputation'; amount: number }
  | { kind: 'careerPoints'; amount: number }
  | { kind: 'modifier'; target: ModifierTarget; multiplier: number; turns: number }
  /** Raises the study-focus skill (capped at 10). */
  | { kind: 'skillUp'; amount: number }
  /** 'dating' starts with the person chosen in the meeting; 'living' uses X as the partner's income. */
  | { kind: 'partner'; status: 'dating' | 'living' | 'none' }
  /** Pay X and own a home. */
  | { kind: 'buyHomeX' }
  /** Pay X: the first shopping-street tile not owned, with this shop on it (rules §16.5.1). */
  | { kind: 'takeOverShop'; shopId: ShopId; reputation: number }
  | { kind: 'closeShop' }
  | { kind: 'independent' }
  /** Pay X as a startup stake. */
  | { kind: 'invest' }
  /** Pay X; with `chance` (decided by the event's hidden roll) X × multiplier comes back at once. */
  | { kind: 'gamble'; chance: number; multiplier: number }
  /** Moves a pillar (rules §17.2). */
  | { kind: 'pillar'; pillar: PillarId; amount: number }
  /** An offer for the best-paying other job the player qualifies for, right after the choice (rules §17.3 burnout). */
  | { kind: 'offerJob' }
  /** Damage on one of the player's tiles: the one lived in, else the first owned (rockfall, rules §21.3). */
  | { kind: 'tileDamage'; amount: number }
  /** A move to another land costs nothing for the rest of this turn (poor_catch, rules §21.3). */
  | { kind: 'freeLandMove' }

export interface LifeOptionDef {
  id: string
  /** Extra condition (★) to choose this option; options without one are always available. */
  requires?: (c: EventContext) => boolean
  effects: EventEffect[]
}

export interface LifeEventDef {
  size: LifeEventSize
  tone: 'good' | 'bad'
  condition: (c: EventContext) => boolean
  /** The amount X shown with the event, from the amount roll in [0, 1). */
  amount?: (c: EventContext, roll: number) => number
  options: LifeOptionDef[]
}

/** X in [min, max], floored to tens. */
const range = (min: number, max: number) => (_: EventContext, roll: number) =>
  Math.floor((min + roll * (max - min)) / 10) * 10

const under65 = (c: EventContext) => c.age < 65

export const LIFE_EVENTS: Record<LifeEventId, LifeEventDef> = {
  // --- small ---
  bonus: {
    size: 'small',
    tone: 'good',
    condition: (c) => c.isCompany && under65(c),
    amount: (c) => Math.floor(c.annualSalary * 0.3),
    options: [
      { id: 'save', effects: [{ kind: 'cashX', factor: 1 }] },
      { id: 'study', effects: [{ kind: 'cashX', factor: 0.5 }, { kind: 'xp', amount: 3 }] },
    ],
  },
  meet: {
    size: 'small',
    tone: 'good',
    condition: (c) => c.partner === null && c.age < 60 && c.meetCandidates > 0,
    options: [
      { id: 'date', effects: [{ kind: 'partner', status: 'dating' }, { kind: 'pillar', pillar: 'bonds', amount: 5 }] },
      { id: 'friends', effects: [{ kind: 'network', amount: 3 }] },
    ],
  },
  workplace: {
    size: 'small',
    tone: 'bad',
    condition: (c) => c.isCompany && under65(c),
    options: [
      { id: 'endure', effects: [{ kind: 'careerPoints', amount: -8 }, { kind: 'pillar', pillar: 'purpose', amount: -5 }] },
      {
        id: 'transfer',
        effects: [{ kind: 'modifier', target: 'work', multiplier: 0.9, turns: 1 }, { kind: 'pillar', pillar: 'purpose', amount: 3 }],
      },
      { id: 'talk', requires: (c) => c.skills.social >= 5, effects: [{ kind: 'network', amount: 3 }] },
    ],
  },
  regulars: {
    size: 'small',
    tone: 'good',
    condition: (c) => c.hasShop,
    options: [
      {
        id: 'cherish',
        effects: [{ kind: 'cash', amount: -50 }, { kind: 'reputation', amount: 0.3 }, { kind: 'pillar', pillar: 'bonds', amount: 5 }],
      },
      { id: 'usual', effects: [{ kind: 'reputation', amount: 0.1 }] },
    ],
  },
  competitor: {
    size: 'small',
    tone: 'bad',
    condition: (c) => c.hasShop,
    options: [
      { id: 'compete', effects: [{ kind: 'cash', amount: -200 }] },
      { id: 'wait', effects: [{ kind: 'reputation', amount: -0.3 }] },
      { id: 'close', effects: [{ kind: 'closeShop' }] },
    ],
  },
  // --- big ---
  illness: {
    size: 'big',
    tone: 'bad',
    condition: () => true,
    options: [
      {
        id: 'rest',
        effects: [
          { kind: 'cash', amount: -400 },
          { kind: 'modifier', target: 'work', multiplier: 0.5, turns: 1 },
          { kind: 'pillar', pillar: 'health', amount: -10 },
        ],
      },
      { id: 'work', effects: [{ kind: 'cash', amount: -700 }, { kind: 'pillar', pillar: 'health', amount: -10 }] },
    ],
  },
  accident: {
    size: 'big',
    tone: 'bad',
    condition: () => true,
    options: [
      {
        id: 'heal',
        effects: [
          { kind: 'cash', amount: -300 },
          { kind: 'modifier', target: 'work', multiplier: 0.5, turns: 1 },
          { kind: 'pillar', pillar: 'health', amount: -8 },
        ],
      },
      {
        id: 'rush',
        effects: [
          { kind: 'cash', amount: -150 },
          { kind: 'modifier', target: 'study', multiplier: 0, turns: 2 },
          { kind: 'pillar', pillar: 'health', amount: -8 },
        ],
      },
    ],
  },
  scam: {
    size: 'big',
    tone: 'bad',
    condition: (c) => c.cash >= 1000,
    amount: (c) => Math.floor(c.cash * 0.3),
    options: [
      { id: 'bite', effects: [{ kind: 'gamble', chance: 0.2, multiplier: 1.5 }] },
      { id: 'refuse', effects: [] },
      { id: 'expose', requires: (c) => c.skills.finance >= 6, effects: [{ kind: 'network', amount: 5 }] },
    ],
  },
  care: {
    size: 'big',
    tone: 'bad',
    condition: (c) => c.age >= 44 && c.age <= 62,
    options: [
      {
        id: 'self',
        effects: [
          { kind: 'modifier', target: 'work', multiplier: 0.7, turns: 2 },
          { kind: 'pillar', pillar: 'bonds', amount: 8 },
          { kind: 'pillar', pillar: 'health', amount: -5 },
        ],
      },
      { id: 'facility', effects: [{ kind: 'cash', amount: -800 }, { kind: 'pillar', pillar: 'bonds', amount: -3 }] },
      {
        id: 'share',
        // Living with a partner lets you share the care without the social condition (rules §15.12).
        requires: (c) => c.skills.social >= 5 || c.partner?.status === 'living',
        effects: [{ kind: 'cash', amount: -300 }, { kind: 'modifier', target: 'work', multiplier: 0.85, turns: 1 }],
      },
    ],
  },
  inherit: {
    size: 'big',
    tone: 'good',
    condition: (c) => c.age >= 38 && c.age <= 62,
    amount: range(800, 1500),
    options: [
      { id: 'take', effects: [{ kind: 'cashX', factor: 1 }] },
      { id: 'share', effects: [{ kind: 'cashX', factor: 0.5 }, { kind: 'network', amount: 10 }] },
    ],
  },
  side_hit: {
    size: 'big',
    tone: 'good',
    condition: (c) => c.plan.side >= 1,
    // X = 4 years of side income, fixed when the event happens (changing the plan before choosing does not move it).
    amount: (c) => Math.floor(c.sideAnnual * 4),
    options: [
      {
        id: 'continue',
        effects: [{ kind: 'modifier', target: 'side', multiplier: 3, turns: 2 }, { kind: 'pillar', pillar: 'purpose', amount: 8 }],
      },
      { id: 'sell', effects: [{ kind: 'cashX', factor: 1 }] },
      {
        id: 'independent',
        requires: (c) => c.skills.tech >= 5 && c.isCompany && under65(c),
        effects: [{ kind: 'independent' }],
      },
    ],
  },
  mentor: {
    size: 'big',
    tone: 'good',
    condition: (c) => under65(c) && (c.plan.study >= 2 || c.network >= 30),
    options: [
      {
        id: 'change',
        effects: [
          { kind: 'skillUp', amount: 2 },
          { kind: 'modifier', target: 'work', multiplier: 0.6, turns: 2 },
          { kind: 'pillar', pillar: 'purpose', amount: 10 },
        ],
      },
      { id: 'decline', effects: [] },
    ],
  },
  home_deal: {
    size: 'big',
    tone: 'good',
    condition: (c) => !c.hasHome && c.cash >= Math.floor(c.homePrice * HOME_DEAL_RATE),
    amount: (c) => Math.floor(c.homePrice * HOME_DEAL_RATE),
    options: [
      // A residential tile at 70%, lived in at once; not with three tiles already (rules §16.3).
      { id: 'buy', effects: [{ kind: 'buyHomeX' }] },
      { id: 'decline', effects: [] },
    ],
  },
  shop_offer: {
    size: 'big',
    tone: 'good',
    condition: (c) =>
      c.shops < SHOP_MAX && c.shopOfferCost > 0 && c.cash >= c.shopOfferCost && (c.skills.social >= 4 || c.network >= 30),
    amount: (c) => c.shopOfferCost,
    options: [
      { id: 'take_over', effects: [{ kind: 'takeOverShop', shopId: 'diner', reputation: 1.3 }] },
      { id: 'decline', effects: [] },
    ],
  },
  move_in: {
    size: 'big',
    tone: 'good',
    condition: (c) => c.partner?.status === 'dating' && c.partnerTurns >= 1,
    // The partner's income by their type (rules §19.3).
    amount: (c, roll) => {
      const t = PARTNER_TYPES[c.partner?.type ?? 'local']
      return range(t.incomeMin, t.incomeMax)(c, roll)
    },
    options: [
      { id: 'live', effects: [{ kind: 'partner', status: 'living' }, { kind: 'pillar', pillar: 'bonds', amount: 10 }] },
      { id: 'stay', effects: [] },
      { id: 'part', effects: [{ kind: 'partner', status: 'none' }, { kind: 'pillar', pillar: 'bonds', amount: -10 }] },
    ],
  },
  startup_invite: {
    size: 'big',
    tone: 'good',
    condition: (c) => under65(c) && !c.investing && c.cash >= 500,
    amount: (c, roll) => Math.min(Math.floor(c.cash / 10) * 10, range(500, 1500)(c, roll)),
    options: [
      { id: 'invest', effects: [{ kind: 'invest' }] },
      { id: 'decline', effects: [] },
    ],
  },
  // --- mega ---
  big_inherit: {
    size: 'mega',
    tone: 'good',
    condition: (c) => c.age >= 35 && c.age <= 65,
    amount: range(3000, 8000),
    options: [
      { id: 'take', effects: [{ kind: 'cashX', factor: 1 }] },
      { id: 'donate', effects: [{ kind: 'cashX', factor: 0.5 }, { kind: 'network', amount: 20 }] },
    ],
  },
  mega_hit: {
    size: 'mega',
    tone: 'good',
    condition: (c) => c.plan.side >= 3,
    amount: range(3000, 6000),
    options: [
      { id: 'sell', effects: [{ kind: 'cashX', factor: 1 }] },
      { id: 'keep', effects: [{ kind: 'modifier', target: 'side', multiplier: 6, turns: 3 }] },
    ],
  },
  // Low purpose (rules §17.3). Kept last so the other events keep their order among candidates.
  burnout: {
    size: 'small',
    tone: 'bad',
    condition: (c) => c.pillars.purpose < PURPOSE_LOW && c.isCompany && under65(c),
    options: [
      {
        id: 'rest',
        effects: [
          { kind: 'modifier', target: 'work', multiplier: 0.7, turns: 1 },
          { kind: 'pillar', pillar: 'purpose', amount: 15 },
          { kind: 'pillar', pillar: 'health', amount: 5 },
        ],
      },
      { id: 'endure', effects: [{ kind: 'pillar', pillar: 'health', amount: -10 }] },
      {
        id: 'change',
        requires: (c) => c.network >= 20,
        effects: [{ kind: 'pillar', pillar: 'purpose', amount: 10 }, { kind: 'offerJob' }],
      },
    ],
  },
  // --- the lands' own (rules §21.3). Kept after the others so a town life draws as before. ---
  big_catch: {
    size: 'small',
    tone: 'good',
    condition: (c) => c.land === 'sea' && c.annualSalary > 0,
    amount: (c) => Math.floor(c.annualSalary * 0.2),
    options: [{ id: 'share', effects: [{ kind: 'cashX', factor: 1 }, { kind: 'pillar', pillar: 'bonds', amount: 3 }] }],
  },
  poor_catch: {
    size: 'big',
    tone: 'bad',
    condition: (c) => c.land === 'sea' && c.isCompany && under65(c),
    options: [
      { id: 'endure', effects: [{ kind: 'modifier', target: 'work', multiplier: 0.8, turns: 2 }] },
      { id: 'move', effects: [{ kind: 'freeLandMove' }] },
    ],
  },
  rockfall: {
    size: 'small',
    tone: 'bad',
    // Only with a tile of one's own to damage (rules §21.3, f25753e): after 65 it was nearly the only small event.
    condition: (c) => c.land === 'valley' && c.tiles > 0,
    options: [{ id: 'clear', effects: [{ kind: 'pillar', pillar: 'health', amount: -5 }, { kind: 'tileDamage', amount: 20 }] }],
  },
  // The same shape as startup_invite (rules §15.7.4): one stake at a time, settled after three time advances.
  vein: {
    size: 'big',
    tone: 'good',
    condition: (c) => c.land === 'valley' && under65(c) && !c.investing && c.cash >= 500,
    amount: (c, roll) => Math.min(Math.floor(c.cash / 10) * 10, range(500, 1500)(c, roll)),
    options: [
      { id: 'invest', effects: [{ kind: 'invest' }] },
      { id: 'decline', effects: [] },
    ],
  },
  // --- everyday small events, open to anyone with no job or holdings (rules §15.7.6, backlog F-4). Kept last. ---
  reunion: {
    size: 'small',
    tone: 'good',
    condition: (c) => c.age >= 35,
    options: [
      {
        id: 'attend',
        effects: [{ kind: 'cash', amount: -100 }, { kind: 'pillar', pillar: 'bonds', amount: 6 }, { kind: 'network', amount: 3 }],
      },
      { id: 'skip', effects: [{ kind: 'pillar', pillar: 'purpose', amount: 2 }] },
    ],
  },
  checkup_flag: {
    size: 'small',
    tone: 'bad',
    condition: (c) => c.age >= 50,
    options: [
      { id: 'change', effects: [{ kind: 'cash', amount: -100 }, { kind: 'pillar', pillar: 'health', amount: 6 }] },
      { id: 'wait', effects: [{ kind: 'pillar', pillar: 'health', amount: -4 }] },
    ],
  },
  local_role: {
    size: 'small',
    tone: 'good',
    condition: (c) => c.age >= 55,
    options: [
      {
        id: 'accept',
        effects: [
          { kind: 'pillar', pillar: 'purpose', amount: 8 },
          { kind: 'pillar', pillar: 'bonds', amount: 5 },
          { kind: 'pillar', pillar: 'health', amount: -3 },
        ],
      },
      {
        id: 'decline',
        effects: [
          { kind: 'pillar', pillar: 'health', amount: 2 },
          { kind: 'pillar', pillar: 'bonds', amount: -2 },
        ],
      },
    ],
  },
  hobby_club: {
    size: 'small',
    tone: 'good',
    condition: (c) => c.age >= 60,
    options: [
      {
        id: 'join',
        effects: [
          { kind: 'cash', amount: -100 },
          { kind: 'pillar', pillar: 'health', amount: 5 },
          { kind: 'pillar', pillar: 'bonds', amount: 5 },
        ],
      },
      { id: 'alone', effects: [{ kind: 'pillar', pillar: 'purpose', amount: 4 }] },
    ],
  },
}

export const LIFE_EVENT_IDS = Object.keys(LIFE_EVENTS) as LifeEventId[]
