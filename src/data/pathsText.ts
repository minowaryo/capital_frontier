// Wording for the non-stock paths (rules §20). Strings only: f1 edits this file; IDs and shapes are 74's.
// Written ahead of the engine: when 74 adds the event IDs to LifeEventId, spread PATHS_EVENT_TEXT into
// LIFE_EVENT_TEXT and swap the numbers in the descriptions for the constants in src/data (rules.md is the source).
import type { DistrictId, Gender, LandId, PartnerType, ShopId } from '../engine/types.ts'
import { LAND_TEXT } from './landText.ts'
import type { LifeEventText } from './lifeEventText.ts'
import { SHOPS } from './possessions.ts'

const cr = (n: number) => `${n.toLocaleString('ja-JP')}万Cr`
/** A district's name in the land the player lives in (rules §21.2); the land defaults to the town. */
const place = (d: DistrictId, land: LandId) => LAND_TEXT[land].districts[d]

// ---- §20.1 Paying from savings -------------------------------------------------------------------------

/** Shown before a payment that sells savings: 「蓄えから 1,240万Cr を出します（手数料 12万Cr）」. */
export function fromSavingsLine(amount: number, fee: number): string {
  return `蓄えから ${cr(amount)} を出します（手数料 ${cr(fee)}）`
}

// ---- §20.2 The town: vigor, the rival, the town's face ---------------------------------------------------

export const VIGOR_NAME = '町の活気'
export const VIGOR_HINT = '活気が高いほど、マスの値段と家賃が上がり、店の客足が増える'

/** Stage names of the vigor (rules §20.2.1), highest first; 70 is also the town face's bar. */
const VIGOR_STAGES: readonly { min: number; name: string }[] = [
  { min: 70, name: '活気にあふれる' },
  { min: 45, name: 'にぎわっている' },
  { min: 20, name: '落ち着いている' },
  { min: 0, name: '寂れている' },
]

export function vigorStage(vigor: number): string {
  return (VIGOR_STAGES.find((s) => vigor >= s.min) ?? VIGOR_STAGES[VIGOR_STAGES.length - 1]).name
}

/** Why the vigor moved this turn (rules §20.2.1), in the same style as the pillar reasons. */
export const VIGOR_REASON_TEXT: Record<string, string> = {
  neglected: '放っておかれた建物',
  rival: 'ライバルも町を育てる',
  keptBuildings: '手入れされた建物',
  ownShops: 'あなたの店',
  partnerLocal: 'パートナーがつなぐ地元の縁',
  newStation: '新しい駅の開業',
  newRoute: '新しい航路',
  newSpring: '新しい湯',
  bigStore: '大型店の開業',
  lumistone: '灯石の発見',
  epidemic: '感染症の流行',
}

/** Reasons that read differently by land (rules §21.3: big_store is a warehouse by the sea, an inn in the valley). */
const VIGOR_REASON_BY_LAND: Partial<Record<LandId, Record<string, string>>> = {
  sea: { bigStore: '船会社の倉庫' },
  valley: { bigStore: '湯治の宿の開業' },
}

const signed = (d: number) => (d > 0 ? `+${d}` : `−${Math.abs(d)}`)

/**
 * The vigor's move for 「この3年のあなた」: 「町の活気 30 → 34（あなたの店 +2、手入れされた建物 +3、放っておかれた建物 −1）」.
 * Reasons without a word are shown by their key; reasons of 0 are left out. '' when nothing moved.
 */
export function vigorLine(
  before: number,
  after: number,
  steps: readonly { reason: string; amount: number }[],
  land: LandId = 'town',
): string {
  const word = (reason: string) => VIGOR_REASON_BY_LAND[land]?.[reason] ?? VIGOR_REASON_TEXT[reason] ?? reason
  const parts = steps.filter((s) => s.amount !== 0).map((s) => `${word(s.reason)} ${signed(s.amount)}`)
  if (before === after && parts.length === 0) return ''
  return parts.length === 0 ? `${VIGOR_NAME} ${before} → ${after}` : `${VIGOR_NAME} ${before} → ${after}（${parts.join('、')}）`
}

/** The one named rival (rules §20.2.3). The person data lives in people.ts (74); these are the words. */
export const RIVAL_TEXT = {
  name: 'ジン',
  /** Age drawn in the picture (like PersonDef.age). */
  age: 34,
  job: '不動産屋の若社長',
  values: '「この町はもっと稼げる。先に動いた者が勝つんだ」',
  /** Image id suggestion for bd: /images/<image>.webp */
  image: 'person-jin',
} as const

/** The rival's job by the age shown (he ages with the player): no longer 「若社長」 past 40. */
export function rivalJob(age: number): string {
  if (age < 40) return RIVAL_TEXT.job
  return age < 65 ? '不動産屋の社長' : '不動産屋の会長'
}

/** Who holds a tile the player does not own, for the tile's note. */
export function tileOwnerLine(owner: 'town' | 'rival', forSale: boolean): string {
  if (owner === 'rival') return `${RIVAL_TEXT.name}のマス。売ってもらうには値段の 2 倍がいる`
  return forSale ? '売り出し中' : '町の人のマス。頼めば値段の 1.5 倍で譲ってもらえる'
}

/**
 * The site of the omen that turns a tile into the land's centre (rules §16.6, §21.3). Each site event belongs to one
 * land, so a line can be given either: the event's ID (as the engine has it) or the land lived in.
 */
export type SiteEventId = 'new_station' | 'new_route' | 'new_spring'
const SITE_LAND: Record<SiteEventId, LandId> = { new_station: 'town', new_route: 'sea', new_spring: 'valley' }
const SITE_NAME: Record<LandId, string> = {
  town: '新しい駅の予定地',
  sea: '新しい航路の港になる砂浜',
  valley: '湯が湧きそうな岩場',
}
const toLand = (where: SiteEventId | LandId): LandId => (where in SITE_LAND ? SITE_LAND[where as SiteEventId] : (where as LandId))

/** The rival bought a tile first (rules §20.2.3), for the life log and 「この3年のあなた」. */
export function rivalBoughtLine(district: DistrictId, stationSite: boolean, where: SiteEventId | LandId = 'town'): string {
  const land = toLand(where)
  return stationSite
    ? `ライバルの${RIVAL_TEXT.name}が、${SITE_NAME[land]}を先に買った。`
    : `ライバルの${RIVAL_TEXT.name}が、${place(district, land)}のマスを買った。`
}

/**
 * The note on a site the rival took (rules §20.2.3, 8f9038d): it can be bought back at twice the price until the
 * outcome is out. `price` is that buy price (buyPrice), so the note and the button say the same amount.
 */
export function siteBuybackLine(price: number, where: SiteEventId | LandId = 'town'): string {
  const land = toLand(where)
  return `${SITE_NAME[land]}は${RIVAL_TEXT.name}のものになった。結果が出る前なら、${RIVAL_TEXT.name}から値段の 2 倍（${cr(price)}）で買い戻せる`
}

/** The buy-out offer on one of the player's tiles, shown in the town tab until the next time advance. */
export function rivalOfferLine(district: DistrictId, price: number, land: LandId = 'town'): string {
  return `${RIVAL_TEXT.name}が、あなたの${place(district, land)}のマスを ${cr(price)} で買いたいと言ってきた。断れば、隣に${RIVAL_TEXT.name}の店ができる。`
}

export const RIVAL_OFFER_ACCEPT = '売る'
export const RIVAL_OFFER_IGNORE = 'そのままにする（断る）'

/** The player sold a tile to the rival. */
export function rivalOfferAcceptedLine(district: DistrictId, price: number, land: LandId = 'town'): string {
  return `${place(district, land)}のマスを、${RIVAL_TEXT.name}に ${cr(price)} で売った。`
}

/** The offer was declined, so the rival opened a shop next to it (rules §20.2.3). */
export function rivalShopOpenedLine(district: DistrictId, land: LandId = 'town'): string {
  return `断られた${RIVAL_TEXT.name}は、あなたの${place(district, land)}のマスの隣に店を開いた。`
}

/** The note on the player's shop next to a rival shop. */
export const RIVAL_SHOP_NEAR = `隣に${RIVAL_TEXT.name}の店：客足が 0.9 倍。そのマスを買い取ればなくなる`

/** The town's face (rules §20.2.4). */
export const TOWN_FACE_NAME = '町の顔役'
export const TOWN_FACE_LINE = '商店街の寄り合いで、町の顔役に推された。祭りの段取りも、困りごとの相談も、まずはあなたのところに来る。'
export const TOWN_FACE_LOST_LINE = '町の顔役を、次の世代に譲った。'
export const ALL_TILES_LINE = '町のすべてのマスを持った'

// ---- §20.3 Growing shops -------------------------------------------------------------------------------

export const SHOP_GROW_TEXT = {
  stand: '店に立つ',
  hire: '人を雇う',
  letGo: '雇うのをやめる',
  hireHint: '1 人で 4 時間分働く。人件費は 1 人 年 90万Cr。65 歳を過ぎても店は回る',
  branchHint: '2 軒目からは、同じ種類の店の評判の半分を引き継ぐ（のれん分け）',
} as const

/** A second or third shop opened, for the life log. */
export function branchOpenedLine(shopId: ShopId, district: DistrictId, count: number, land: LandId = 'town'): string {
  return `${place(district, land)}に、${count} 軒目の${SHOPS[shopId].name}を開いた。`
}

// ---- §20.4 People and family ---------------------------------------------------------------------------

/** partner_dream changes with the partner's type (rules §20.4.1): a shop, a company or a field. */
export const PARTNER_DREAM_BODY: Record<PartnerType, string> = {
  local: 'パートナーが「この町で、自分の店を出してみたい」と言い出した。前から温めていた話らしい。',
  venture: 'パートナーが「会社を立ち上げたい。今しかない気がする」と言い出した。目が輝いている。',
  steady: 'パートナーが「小さな畑を借りて、野菜を育ててみたい」と言い出した。休みの日のたびに話している。',
}

/** The new life events of rules §20.4, keyed by the IDs in rules.md. */
export const PATHS_EVENT_TEXT: Record<
  'partner_transfer' | 'partner_quarrel' | 'partner_dream' | 'partner_illness' | 'child' | 'child_path' | 'grandchild',
  LifeEventText
> = {
  partner_transfer: {
    title: 'パートナーの転勤',
    body: () => 'パートナーに、遠くの町への転勤の話が来た。断れば、出世の道が細くなるかもしれない。',
    options: {
      alone: { label: '単身で行ってもらう', description: () => '離れて暮らす。次の6年は相手の年収 1.2 倍、つながり −5' },
      change: { label: '仕事を変えてもらう', description: () => 'この町に残ってもらう。相手の年収 −50万Cr（ずっと）、つながり +3' },
    },
  },
  partner_quarrel: {
    title: 'すれ違い',
    body: () => 'ささいなことから、けんかが続いている。食卓の会話が、だんだん短くなってきた。',
    options: {
      talk: { label: '話し合う', description: () => '夜更けまで話す。つながり +3' },
      leave: { label: 'そっとしておく', description: () => '時間が解決するのを待つ。つながり −5' },
      trip: { label: '旅行に誘う（対人5以上）', description: () => '二人で知らない町へ。現金 −200万Cr、つながり +8' },
    },
  },
  partner_dream: {
    title: 'パートナーの夢',
    body: () => 'パートナーが「やってみたいことがある」と言い出した。',
    options: {
      support: { label: '応援する', description: () => '貯金を少し回す。現金 −300万Cr、やりがい +3、相手の年収 +50万Cr（ずっと）' },
      wait: { label: '今は待ってもらう', description: () => 'もう少し先にしようと話す。つながり −3' },
    },
  },
  partner_illness: {
    title: 'パートナーの病気',
    body: () => 'パートナーが体調を崩した。しばらく、ゆっくり休む時間が要りそうだ。',
    options: {
      care: { label: '自分で看る', description: () => 'そばにいる時間を増やす。次の3年は仕事の稼ぎが 0.8 倍、つながり +5' },
      treat: { label: '治療を頼む', description: () => '腕のいい病院に任せる。現金 −400万Cr' },
    },
  },
  child: {
    title: '家族が増える話',
    body: () => '家族が増えるかもしれない、という話になった。部屋の広さ、仕事の時間、これからの暮らし。考えることはたくさんある。',
    options: {
      welcome: { label: '子どもを迎える', description: () => '20 歳になるまで、生活費が 1 人につき 25% 増える。つながりとやりがいが毎回少しずつ伸びる' },
      later: { label: '今はふたりで', description: () => '今の暮らしを続ける' },
    },
  },
  child_path: {
    title: '子の進路',
    body: () => '子どもが 20 歳になった。これからの道を、自分で決めたいと言っている。',
    options: {
      own_way: { label: '好きな道へ', description: () => '背中を押して送り出す。つながり +3' },
      help_shop: { label: '店を手伝ってもらう（店あり）', description: () => '店に入ってもらう。人件費なしの働き手 1 人。近くにいる間、つながりが毎回伸びる' },
    },
  },
  grandchild: {
    title: '孫',
    body: () => '孫が生まれた、と知らせが届いた。写真の中で、小さな手を握りしめている。',
    options: {
      visit: { label: '会いに行く', description: () => '抱っこさせてもらう。現金 −100万Cr、つながり +8' },
      gift: { label: 'お祝いを送る', description: () => '手紙を添えて。現金 −200万Cr、つながり +4' },
    },
  },
}

/** The marry option on move_in (rules §20.4.2). */
export const MARRY_OPTION = {
  label: '結婚する（交際6年以上）',
  description: () => '式を挙げて、一緒に暮らす。現金 −300万Cr、つながり +15',
} as const

/** Children's names, drawn by the personal RNG (rules §20.4.3). Short katakana, distinct from PEOPLE and the rival. */
export const CHILD_NAMES: readonly { name: string; gender: Gender }[] = [
  { name: 'ミナ', gender: 'woman' },
  { name: 'ハル', gender: 'man' },
  { name: 'ユイ', gender: 'woman' },
  { name: 'ソラ', gender: 'man' },
  { name: 'ヒナ', gender: 'woman' },
  { name: 'リク', gender: 'man' },
  { name: 'コト', gender: 'woman' },
  { name: 'タイチ', gender: 'man' },
  { name: 'ナギ', gender: 'woman' },
  { name: 'アオ', gender: 'man' },
  { name: 'スズ', gender: 'woman' },
  { name: 'ケイ', gender: 'man' },
]

const childWord = (gender: Gender) => (gender === 'woman' ? '娘' : '息子')

/** A child is born, for the life log. */
export function childBornLine(name: string, gender: Gender): string {
  return `${childWord(gender)}の${name}が生まれた。`
}

/** The child's path at 20, for the life log. */
export function childPathLine(name: string, gender: Gender, helpsShop: boolean): string {
  return helpsShop ? `${childWord(gender)}の${name}が、店を手伝い始めた。` : `${childWord(gender)}の${name}が、自分の道を歩き始めた。`
}

export interface Legacy {
  /** The child who helps at a shop, if any: they carry it on. */
  heir?: { name: string; gender: Gender; shopId: ShopId; district: DistrictId }
  tiles: number
  shops: number
  children: number
  grandchildren: number
  /** The land lived in at the end, for the shop's district name; the town when absent. */
  land?: LandId
}

/** 「残したもの」 on the result screen (rules §20.4.4): who carries on the shop, then one summary line. */
export function legacyLines(legacy: Legacy): string[] {
  const out: string[] = []
  const { heir } = legacy
  if (heir) out.push(`${childWord(heir.gender)}の${heir.name}が、${place(heir.district, legacy.land ?? 'town')}の${SHOPS[heir.shopId].name}を継いだ。`)
  const parts: string[] = []
  if (legacy.tiles > 0) parts.push(`町のマス ${legacy.tiles}`)
  if (legacy.shops > 0) parts.push(`店 ${legacy.shops} 軒`)
  if (legacy.children > 0) parts.push(`子ども ${legacy.children} 人`)
  if (legacy.grandchildren > 0) parts.push(`孫 ${legacy.grandchildren} 人`)
  if (parts.length > 0) out.push(`残したもの：${parts.join('、')}`)
  return out
}
