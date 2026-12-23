// Wording for the birth lands (rules §21). Strings only: f1 edits this file; IDs, values and shapes are 74's
// (src/data/lands.ts). Source of the scenes: docs/superpowers/specs/2026-12-06-peoples-and-stimuli.md §2.
import type { DistrictId, EventId, IndustryId, LandId } from '../engine/types.ts'
import type { LifeEventText } from './lifeEventText.ts'

const cr = (n: number) => `${n.toLocaleString('ja-JP')}万Cr`

export interface LandText {
  /** Full name for the start screen: 「浜と舟の港」. */
  name: string
  /** One word for tables and the result screen: 「海」. */
  short: string
  /** The land's day in three lines, at the top of the start screen (rules §21.1). */
  day: readonly [string, string, string]
  /** District names by role (rules §21.2). The town's are the ones in town.ts. */
  districts: Record<DistrictId, string>
  /** What the big_store event becomes here (rules §21.3). */
  bigStore: string
  /** The money placements, by the world industry they follow (rules §21.3, §18.3). */
  placements: Record<IndustryId, { name: string; description: string }>
  /** How the placements are counted and named in prose (rules §21.3): 株・株価・株 in the town, 口・1口の値・持ち分 elsewhere. */
  stake: { unit: string; price: string; word: string }
  /** The land's pull on the pillars every turn, for 「この3年のあなた」 (rules §21.3). */
  pillarReason: string
  /** As a move destination (rules §21.4). */
  moveLabel: string
}

export const LAND_TEXT: Record<LandId, LandText> = {
  town: {
    name: '川沿いの町',
    short: '町',
    day: [
      '目覚ましで起き、駅前から電車に乗る。昼は机の前で数字を見る。',
      '夕方、商店街で惣菜を買う。株価と家賃の話が、ここでは天気の話と同じだ。',
      '夜、窓から川の向こうの明かりを見る。森や海や谷から来た品は、ここで値段がつく。',
    ],
    districts: { station: '駅前', shops: '商店街', homes: '住宅地', factory: '工場', outskirts: '郊外', vacant: '空き地' },
    bigStore: '駅前の大型店',
    placements: {
      consumer: { name: '生活消費の株', description: '暮らしの品を売る会社。景気に左右されにくい' },
      construction: { name: '建設・不動産の株', description: '建物と土地の会社。金利と町の開発で動く' },
      energy: { name: 'エネルギーの株', description: '燃料と電気の会社。資源の出来事で大きく動く' },
      tech: { name: 'テクノロジーの株', description: '新しい技術の会社。伸びも落ち込みも大きい' },
    },
    stake: { unit: '株', price: '株価', word: '株' },
    pillarReason: '',
    moveLabel: '川沿いの町へ移り住む',
  },
  sea: {
    name: '浜と舟の港',
    short: '海',
    day: [
      'まだ暗いうちに舟を出す。風の向きと潮の匂いで、今日の漁場を決める。',
      '昼は浜で網から魚を外し、干し場に並べる。女も男も、子どもも年寄りも一緒だ。',
      '夕方の市で、その日の値が決まる。夜は舟の明かりが連なり、隣の舟と酒を回す。',
    ],
    districts: { station: '港', shops: '魚市場', homes: '浜の家', factory: '干し場', outskirts: '塩田', vacant: '砂浜' },
    bigStore: '大きな船会社の倉庫',
    placements: {
      consumer: { name: '船の持ち分', description: '漁の舟に出資し、水揚げを分けてもらう。暮らしの品と同じに、底堅い' },
      construction: { name: '干物の蔵', description: '干物と塩漬けを蓄える蔵の持ち分。港の普請とともに動く' },
      energy: { name: '交易の組合', description: '遠くの町へ品を運ぶ組合。燃料と航路の出来事で大きく動く' },
      tech: { name: '網と舟の工房', description: '新しい網や舟を作る工房。当たれば大きいが、外れも大きい' },
    },
    stake: { unit: '口', price: '1口の値', word: '持ち分' },
    pillarReason: '浜は皆で働く',
    moveLabel: '浜と舟の港へ移り住む',
  },
  valley: {
    name: '石と湯の谷',
    short: '谷',
    day: [
      '朝、谷の底から湯気が上がる。人々は坑道や石切り場へ向かう。',
      '昼は岩を割る音が谷にこだまする。崩れる前の岩の鳴り方を聞き分けられる人は、一目置かれる。',
      '仕事のあとは湯に浸かり、体の痛むところを言い合う。夜は家々の明かりが寄り添う。',
    ],
    districts: { station: '湯の町', shops: '石工の通り', homes: '谷の家', factory: '坑道', outskirts: '段々畑', vacant: '岩場' },
    bigStore: '大きな湯治の宿',
    placements: {
      consumer: { name: '湯の宿の持ち分', description: '湯治の宿に出資し、泊まり客の上がりを分けてもらう。底堅い' },
      construction: { name: '石工の組合', description: '土台の石を切り出して売る組合。町の普請とともに動く' },
      energy: { name: '坑道の持ち分', description: '鉱を掘る坑道の持ち分。資源の出来事で大きく動く' },
      tech: { name: '灯石の研究所', description: '光る石の使い道を探る研究所。当たれば大きいが、外れも大きい' },
    },
    stake: { unit: '口', price: '1口の値', word: '持ち分' },
    pillarReason: '体を張る谷の仕事',
    moveLabel: '石と湯の谷へ移り住む',
  },
}

/** A town event's words in the shape of rules.ts EVENTS (omen, outcome text and clue); the values stay 74's. */
export interface TownEventWords {
  omen: string
  outcomes: readonly { text: string; clue: string }[]
}

/** The land-only town events (rules §21.3). Outcome order: the one that happens first, then the one that does not. */
export const LAND_TOWN_EVENT_TEXT: Record<'new_route' | 'new_spring' | 'storm', TownEventWords> = {
  new_route: {
    omen: '遠くの町と結ぶ新しい航路を、この浜に開く話が持ち上がった',
    outcomes: [
      { text: '新しい航路が開き、砂浜が港になった', clue: '浜で桟橋の杭打ちが始まった' },
      { text: '航路の話は立ち消えになった', clue: '船会社が「水深が足りない」と言い出した' },
    ],
  },
  new_spring: {
    omen: '岩場の割れ目から、温かい湯気が上がっているという',
    outcomes: [
      { text: '新しい湯が湧き、岩場が湯の町になった', clue: '掘り抜いた穴から、湯が噴き上がった' },
      { text: '湯気はすぐに細り、湯は湧かなかった', clue: '湯気の量が日ごとに減っている' },
    ],
  },
  storm: {
    omen: '沖の雲が厚く、年寄りたちが「大きいのが来る」と言っている',
    outcomes: [
      { text: '嵐が浜を襲い、海側の家や蔵が傷んだ', clue: '舟が次々と陸に上げられている' },
      { text: '嵐は沖でそれていった', clue: '風向きが変わり、雲が切れ始めた' },
    ],
  },
}

/** big_store and lumistone as they read in each land (rules §21.3). The town keeps the words in rules.ts. */
export const LAND_EVENT_VARIANT_TEXT: Record<'sea' | 'valley', Partial<Record<'big_store' | 'lumistone', TownEventWords>>> = {
  sea: {
    big_store: {
      omen: '港に、大きな船会社が倉庫を建てる計画',
      outcomes: [
        { text: '港に大きな船会社の倉庫ができた', clue: '倉庫の土台の石が運び込まれた' },
        { text: '浜の反対で、倉庫の計画が取りやめになった', clue: '魚市場の反対の署名が、港の半分を超えた' },
      ],
    },
  },
  valley: {
    big_store: {
      omen: '湯の町に、大きな湯治の宿を建てる計画',
      outcomes: [
        { text: '湯の町に大きな湯治の宿ができた', clue: '宿の名前の入った幟が、谷の入口に立った' },
        { text: '谷の反対で、大きな宿の計画が取りやめになった', clue: '古い宿の主たちが連名で反対を出した' },
      ],
    },
    lumistone: {
      omen: '坑道の奥の深い地層で、淡く光る石が見つかったという噂',
      outcomes: [
        { text: '新しい鉱物「灯石（ともしいし）」と確認された', clue: '調査団が坑道に入った。昼に日を浴びた石が、夜じゅう光り続けたという' },
        { text: 'ただの石英だった', clue: '「光って見えたのは、坑道の明かりの照り返しでは」との声が出ている' },
      ],
    },
  },
}

/**
 * A town event's words as they read in a land (rules §21.3): the land's own reading first (big_store, lumistone),
 * then the land-only events (new_route, new_spring, storm). undefined means the words in rules.ts EVENTS.
 */
export function landEventWords(land: LandId, eventId: EventId): TownEventWords | undefined {
  if (land !== 'town') {
    const variant = LAND_EVENT_VARIANT_TEXT[land][eventId as 'big_store' | 'lumistone']
    if (variant) return variant
  }
  return eventId in LAND_TOWN_EVENT_TEXT ? LAND_TOWN_EVENT_TEXT[eventId as keyof typeof LAND_TOWN_EVENT_TEXT] : undefined
}

/** The land events of rules §21.3. Effects follow rules.md; numbers here are the ones written there. */
export const LAND_LIFE_EVENT_TEXT: Record<'big_catch' | 'poor_catch' | 'rockfall' | 'vein', LifeEventText> = {
  big_catch: {
    title: '大漁',
    body: () => '群れが浜のすぐ沖まで来た。港じゅうの舟が出て、網が上がるたびに歓声が上がる。',
    options: {
      share: { label: '浜で分け合う', description: (x) => `水揚げの取り分。現金 +${cr(x)}、つながり +3` },
    },
  },
  poor_catch: {
    title: '不漁が続く',
    body: () => '何度舟を出しても、網が軽い。よその港では獲れているという噂も聞こえてくる。',
    options: {
      endure: { label: 'この浜で耐える', description: () => '次の6年は仕事の稼ぎが 0.8 倍' },
      move: { label: 'ほかの土地へ移る', description: () => '舟の民は動けるのが強み。今なら引っ越しの費用がかからない（持っているマスは先に売る）' },
    },
  },
  rockfall: {
    title: '落石',
    body: () => '夜のうちに、谷の斜面から岩が転がり落ちた。けが人も、壊れた家も出た。',
    options: {
      clear: { label: '片付けに出る', description: () => '健康 −5、あなたのマス 1 つの傷み +20' },
    },
  },
  vein: {
    title: '新しい鉱脈',
    body: (x) => `坑道の奥で、新しい鉱脈が見つかった。掘り進める組に、${cr(x)} 出資しないかと誘われた。`,
    options: {
      invest: { label: '出資する', description: (x) => `現金 −${cr(x)}。9年後に結果が出る（大当たりも、空振りもある）` },
      decline: { label: '断る', description: () => '何もしない' },
    },
  },
}

/** News from another land when its town event happens (rules §21.4), with what it does here. */
export const OTHER_LAND_NEWS: Record<'new_station' | 'new_route' | 'new_spring' | 'lumistone', string> = {
  new_station: '川沿いの町に新しい駅ができた',
  new_route: '港に新しい航路が開いた',
  new_spring: '谷に新しい湯が湧いた',
  lumistone: '谷で灯石が見つかった',
}

/** The news line: 「港に新しい航路が開いた。人と物が行き来し、次の3年は店の客足が少し増えそうだ」. */
export type OtherLandNewsId = keyof typeof OTHER_LAND_NEWS

export function otherLandNewsLine(eventId: OtherLandNewsId): string {
  return `${OTHER_LAND_NEWS[eventId]}。人と物が行き来し、次の3年は店の客足が少し増えそうだ`
}

/**
 * The people of the other lands on the result screen (rules §21.4): one per land, shown for the two the player
 * was not born in. Distinct from PEOPLE, the rival and the children's names (data/family.ts).
 */
export const OTHER_LAND_PEOPLE: Record<LandId, { name: string }> = {
  town: { name: 'トオル' },
  sea: { name: 'イサナ' },
  valley: { name: 'コウ' },
}
