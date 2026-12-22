// Wording for life events (possessions spec §7.5). Strings only: f1 edits this file; keys and shapes are 74's.
// `x` is the event's amount X (0 when the event has none). Keep the text consistent with lifeEvents.ts effects.
import type { LifeEventId } from '../engine/types.ts'
import { LAND_LIFE_EVENT_TEXT } from './landText.ts'
import { HOME_LIVING_MULTIPLIER, PARTNER_LIVING_MULTIPLIER, PARTNER_PENSION_PER_YEAR } from './possessions.ts'
import { CHILD_LIVING_SHARE, CHILD_SHOP_SKILL, CHILDREN, MARRY_BONDS, MARRY_COST, MARRY_PARTNER_TURNS } from './family.ts'

export interface LifeEventText {
  title: string
  body: (x: number) => string
  /** `costs` is the decision's multiplier on cash costs (an illness found by a checkup costs half); 1 when absent. */
  options: Record<string, { label: string; description: (x: number, costs?: number) => string }>
  /** Result lines of a gamble option ('win' / 'lose'), for the turn result and the life log. */
  outcomes?: Record<'win' | 'lose', (x: number) => string>
}

const cr = (n: number) => `${n.toLocaleString('ja-JP')}万Cr`

export const LIFE_EVENT_TEXT: Record<LifeEventId, LifeEventText> = {
  bonus: {
    title: '臨時ボーナス',
    body: (x) => `会社の業績がよく、臨時ボーナス ${cr(x)} が出た。`,
    options: {
      save: { label: '貯める', description: (x) => `現金 +${cr(x)}` },
      study: { label: '学びに回す', description: (x) => `現金 +${cr(Math.floor(x / 2))}、学習の経験値 +3` },
    },
  },
  meet: {
    title: '出会い',
    body: () => '友人の集まりに顔を出すと、新しい出会いがあった。もう一度会ってみたい人はいるだろうか。',
    options: {
      date: { label: '交際を始める', description: () => '交際中になる。いずれ一緒に暮らす話が出るかもしれない' },
      friends: { label: '友人のままでいる', description: () => '人脈 +3' },
    },
  },
  workplace: {
    title: '職場の人間関係',
    body: () => '職場の人間関係がこじれてしまった。どう向き合うかで、この先の居心地が変わる。',
    options: {
      endure: { label: '我慢する', description: () => '昇進までの仕事の時間が 8 時間ぶん遠のく' },
      transfer: { label: '部署を変える', description: () => '新しい部署で一からやり直す。慣れるまで、次の3年は仕事の稼ぎが 0.9 倍' },
      talk: { label: '話して収める（対人5以上）', description: () => '腹を割って話し、こじれがほどける。人脈 +3' },
    },
  },
  regulars: {
    title: '常連客',
    body: () => '店に常連客がついた。毎週、同じ席に座る。',
    options: {
      cherish: { label: '大事にする', description: () => '一品おまけをつける。現金 −50万Cr、評判 +0.3' },
      usual: { label: 'いつもどおり', description: () => '評判 +0.1' },
    },
  },
  competitor: {
    title: '近くに大きな店',
    body: () => '店の近くに大きな店ができた。客足が気になる。',
    options: {
      compete: { label: '対抗する', description: () => '看板と品を見直す。現金 −200万Cr、評判は守れる' },
      wait: { label: '様子を見る', description: () => '評判 −0.3' },
      close: { label: '店を閉める', description: () => '開店費の一部が戻り、店の時間は仕事に回る' },
    },
  },
  illness: {
    title: '入院',
    body: () => '体調を崩して入院した。無理をしなければ、体は戻ってくる。',
    options: {
      rest: {
        label: '治療に専念する',
        description: (_x, costs = 1) => `しばらく仕事を離れ、体を休める。現金 −${cr(Math.floor(400 * costs))}、次の3年は仕事の稼ぎが半分`,
      },
      work: {
        label: '働きながら治す',
        description: (_x, costs = 1) => `仕事を続けながら通院する。長引いて医療費がかさむ。現金 −${cr(Math.floor(700 * costs))}`,
      },
    },
  },
  accident: {
    title: '事故',
    body: () => '事故でけがをした。命に別状はない。',
    options: {
      heal: { label: 'しっかり治す', description: () => '焦らず、元どおりになるまで治す。現金 −300万Cr、次の3年は仕事の稼ぎが半分' },
      rush: { label: '早く戻る', description: () => '早めに職場へ戻る。疲れが残る。現金 −150万Cr、次の6年は学習が身につかない' },
    },
  },
  scam: {
    title: 'うまい投資話',
    body: (x) => `知人から「必ず儲かる」投資話を持ちかけられた。求められた額は ${cr(x)}。`,
    options: {
      bite: { label: '乗る', description: (x) => `${cr(x)} を預ける。「半年で倍になる」と言う` },
      refuse: { label: '断る', description: () => '何も起きない' },
      expose: { label: '見抜いて周りに知らせる（金融6以上）', description: () => '話の裏を見抜いて知らせ、感謝される。人脈 +5' },
    },
    outcomes: {
      win: (x) => `話は本当だった。${cr(Math.floor(x * 1.5))} が戻ってきた。ただ、二度目はないだろう。`,
      lose: () => '話の相手とは連絡がつかなくなった。預けたお金は戻らなかった。高い授業料だったが、次は見抜ける。',
    },
  },
  care: {
    title: '親の介護',
    body: () => '親の物忘れが増え、介護が必要になった。ひとりで抱え込まなくていい。',
    options: {
      self: { label: '自分で看る', description: () => 'そばにいる時間を取る。次の6年は仕事の稼ぎが 0.7 倍' },
      facility: { label: '施設に頼む', description: () => '専門の人に任せ、自分は会いに通う。現金 −800万Cr' },
      share: { label: '家族と分担する（対人5以上か、誰かと暮らしている）', description: () => '家族で交代して看る。現金 −300万Cr、次の3年は仕事の稼ぎが 0.85 倍' },
    },
  },
  inherit: {
    title: '遺産',
    body: (x) => `親戚の遺産 ${cr(x)} を受け継いだ。`,
    options: {
      take: { label: '受け取る', description: (x) => `現金 +${cr(x)}` },
      share: { label: '一部を家族に渡す', description: (x) => `現金 +${cr(Math.floor(x / 2))}、人脈 +10` },
    },
  },
  side_hit: {
    title: '副業が話題に',
    body: () => '副業の仕事が話題になり、依頼が殺到している。',
    options: {
      continue: { label: '続ける', description: () => '次の6年は副業の稼ぎが 3 倍' },
      sell: { label: '権利を売る', description: () => '副業の年収の 4 年分を一度に受け取る' },
      independent: { label: '独立する（技術5以上）', description: () => '会社を辞めて独立する。仕事の時間も副業として稼ぐ' },
    },
  },
  mentor: {
    title: '師との出会い',
    body: () => '講演のあと、講師から声をかけられた。弟子入りしないか、と。',
    options: {
      change: { label: '道を変える', description: () => '学んでいる能力 +2。次の6年は仕事の稼ぎが 0.6 倍' },
      decline: { label: '断る', description: () => '今の道を続ける' },
    },
  },
  home_deal: {
    title: '家を譲りたい',
    body: (x) => `知人が、家を ${cr(x)} で譲りたいと言っている。相場より3割安い。`,
    options: {
      buy: { label: '買う', description: (x) => `現金 −${cr(x)}、持ち家になる。家賃がなくなり、生活費が ${HOME_LIVING_MULTIPLIER} 倍` },
      decline: { label: '断る', description: () => '今の住まいのまま' },
    },
  },
  shop_offer: {
    title: '店を継がないか',
    body: () => '引退する食堂の店主から、店を継がないかと言われた。常連もついている。',
    options: {
      take_over: { label: '継ぐ', description: (x) => `店主の味と常連ごと、商店街のマスを引き継ぐ。現金 −${cr(x)}、評判 1.3 から始まる` },
      decline: { label: '断る', description: () => '今の暮らしのまま' },
    },
  },
  move_in: {
    title: '一緒に暮らす話',
    body: (x) => `交際相手と、一緒に暮らさないかという話が出た。相手の年収は ${cr(x)}。`,
    options: {
      live: { label: '一緒に暮らす', description: (x) =>
          `生活費が ${PARTNER_LIVING_MULTIPLIER} 倍、相手の収入 年 ${cr(x)} が入る（65歳からは年 ${cr(PARTNER_PENSION_PER_YEAR)}）` },
      marry: { label: '★結婚する', description: (x) =>
          `一緒に暮らすのと同じ（相手の収入 年 ${cr(x)}）に、式の費用 −${cr(MARRY_COST)}、つながり +${MARRY_BONDS}（一緒に暮らすだけなら +10）。交際 ${MARRY_PARTNER_TURNS} ターン以上` },
      stay: { label: '今のままでいる', description: () => '交際を続ける' },
      part: { label: '別れる', description: () => 'それぞれの道を歩む。一人に戻る' },
    },
  },
  startup_invite: {
    title: '起業の誘い',
    body: (x) => `友人が会社を立ち上げる。${cr(x)} 出資しないか、と誘われた。`,
    options: {
      invest: { label: '出資する', description: (x) => `現金 −${cr(x)}。9年後に結果が出る（大化けも、ゼロもある）` },
      decline: { label: '断る', description: () => '何もしない' },
    },
  },
  big_inherit: {
    title: '大きな遺産',
    body: (x) => `会ったこともない遠い親戚の遺産 ${cr(x)} が転がり込んだ。`,
    options: {
      take: { label: '受け取る', description: (x) => `現金 +${cr(x)}` },
      donate: { label: '半分を寄付する', description: (x) => `現金 +${cr(Math.floor(x / 2))}、人脈 +20` },
    },
  },
  mega_hit: {
    title: '大手から声',
    body: (x) => `副業の作品に大手から声がかかった。権利を ${cr(x)} で買いたいという。`,
    options: {
      sell: { label: '権利を売る', description: (x) => `現金 +${cr(x)}` },
      keep: { label: '持ち続ける', description: () => '次の9年は副業の稼ぎが 6 倍' },
    },
  },
  burnout: {
    title: '燃え尽き',
    body: () => '朝、体が動かない日が増えた。好きだったはずの仕事が、重たく感じる。',
    options: {
      rest: { label: '休む', description: () => '少し仕事を離れ、自分を取り戻す。次の3年は仕事の稼ぎが 0.7 倍、やりがい +15、健康 +5' },
      endure: { label: 'このまま続ける', description: () => '気持ちを押し込めて働く。健康 −10' },
      change: { label: '転職を考える', description: () => '知り合いに相談し、別の道を探す。やりがい +10、今と違う職の誘いが 1 つ届く' },
    },
  },
  reunion: {
    title: '同窓会の案内',
    body: () => '学生時代の同窓会の案内が届いた。会場は遠く、行くなら泊まりがけになる。',
    options: {
      attend: { label: '顔を出す', description: () => '懐かしい顔と夜通し話す。現金 −100万Cr、つながり +6、人脈 +3' },
      skip: { label: '今回は見送る', description: () => 'その週末は自分のことに使う。やりがい +2' },
    },
  },
  checkup_flag: {
    title: '健診の数値',
    body: () => '健康診断の結果に、要注意の印がついていた。今すぐどうこうではないが、気にはなる。',
    options: {
      change: { label: '暮らしを改める', description: () => '食事を見直し、歩く習慣をつける。現金 −100万Cr、健康 +6' },
      wait: { label: '様子を見る', description: () => '忙しさに紛れて、そのままにする。健康 −4' },
    },
  },
  local_role: {
    title: '地域の世話役',
    body: () => '地域の世話役を引き受けてくれないかと頼まれた。顔の広さを見込まれてのことらしい。',
    options: {
      accept: { label: '引き受ける', description: () => '行事や見回りで町を走り回る。やりがい +8、つながり +5、健康 −3' },
      decline: { label: '断る', description: () => '自分の暮らしを大事にする。健康 +2、つながり −2' },
    },
  },
  hobby_club: {
    title: '趣味の会',
    body: () => '近所の趣味の会に誘われた。週に一度、同じ年ごろの人たちが集まっているという。',
    options: {
      join: { label: '入る', description: () => '道具をそろえ、仲間と出かける。現金 −100万Cr、健康 +5、つながり +5' },
      alone: { label: '一人で楽しむ', description: () => '自分のペースで好きなことを続ける。やりがい +4' },
    },
  },
  // People and family (rules §20.4).
  partner_transfer: {
    title: '相手の転勤の話',
    body: () => '相手に、遠くの町への転勤の話が来た。',
    options: {
      alone: { label: '単身で行ってもらう', description: () => 'つながり −5。次の 6 年、相手の年収 ×1.2' },
      change: { label: '仕事を変えてもらう', description: () => '相手の年収 −50万Cr（ずっと）、つながり +3' },
    },
  },
  partner_quarrel: {
    title: 'けんかが続く',
    body: () => 'ささいなことから、けんかが続いている。',
    options: {
      talk: { label: '話し合う', description: () => 'つながり +3' },
      leave: { label: 'そっとしておく', description: () => 'つながり −5' },
      trip: { label: '★旅行に誘う', description: () => '現金 −200万Cr、つながり +8（対人 5 以上）' },
    },
  },
  partner_dream: {
    title: '相手のやりたいこと',
    body: (x) => `相手が「やってみたいことがある」と言い出した。${PARTNER_DREAMS[x] ?? PARTNER_DREAMS[0]}`,
    options: {
      support: { label: '応援する', description: () => '現金 −300万Cr、やりがい +3、相手の年収 +50万Cr（ずっと）' },
      wait: { label: '今は待ってもらう', description: () => 'つながり −3' },
    },
  },
  partner_illness: {
    title: '相手の体調',
    body: () => '相手が体調を崩した。',
    options: {
      care: { label: '自分で看る', description: () => '次の 3 年、仕事の稼ぎ ×0.8。つながり +5' },
      treat: { label: '治療を頼む', description: () => '現金 −400万Cr' },
    },
  },
  child: {
    title: '家族が増える話',
    body: (x) => `家族が増えるかもしれない、という話になった。生まれたら名前は「${childName(x)}」にしよう。`,
    options: {
      welcome: { label: '子どもを迎える', description: () =>
          `20 歳になるまで、生活費 +${Math.round(CHILD_LIVING_SHARE * 100)}%（1 人ごと）、つながり 毎ターン +2・やりがい 毎ターン +1` },
      not_now: { label: '今はふたりで', description: () => '何もしない' },
    },
  },
  child_path: {
    title: '子の進路',
    // No fixed age: the path comes in the advance the child reaches 20 or later (backlog CX-10).
    body: (x) => `${childName(x)}も大人になった。これからの道を話し合った。`,
    options: {
      own_way: { label: '好きな道へ', description: () => 'つながり +3' },
      help_shop: { label: '★店を手伝ってもらう', description: () =>
          `店に人として入る（人件費なし、能力 ${CHILD_SHOP_SKILL}）。近くにいる間、つながり 毎ターン +1（店があり、人の空きがあるとき）` },
    },
  },
  grandchild: {
    title: '孫の誕生',
    body: () => '孫が生まれた。',
    options: {
      visit: { label: '会いに行く', description: () => '現金 −100万Cr、つながり +8。以後、つながり 毎ターン +1' },
      gift: { label: 'お祝いを送る', description: () => '現金 −200万Cr、つながり +4。以後、つながり 毎ターン +1' },
    },
  },
  // The lands' own events (rules §21.3), worded in landText.ts.
  ...LAND_LIFE_EVENT_TEXT,
}

/** What the partner wants to do, by type (local, venture, steady; partner_dream's X). */
const PARTNER_DREAMS: readonly string[] = [
  '町で小さな店をやってみたいらしい。',
  '仲間と会社を立ち上げたいらしい。',
  '畑を借りて作物を育ててみたいらしい。',
]

/** A child's name, by the index the child event drew (src/data/family.ts). */
export function childName(index: number): string {
  return CHILDREN[index]?.name ?? CHILDREN[0].name
}
