// Wording for life events (possessions spec §7.5). Strings only: f1 edits this file; keys and shapes are 74's.
// `x` is the event's amount X (0 when the event has none). Keep the text consistent with lifeEvents.ts effects.
import type { LifeEventId } from '../engine/types.ts'

export interface LifeEventText {
  title: string
  body: (x: number) => string
  options: Record<string, { label: string; description: (x: number) => string }>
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
    body: () => '友人の集まりで、気の合う人と出会った。',
    options: {
      date: { label: '交際を始める', description: () => '交際中になる。いずれ一緒に暮らす話が出るかもしれない' },
      friends: { label: '友人のままでいる', description: () => '人脈 +3' },
    },
  },
  workplace: {
    title: '職場の人間関係',
    body: () => '職場の人間関係がこじれてしまった。',
    options: {
      endure: { label: '我慢する', description: () => '昇進までの累計が 8 時間ぶん遠のく' },
      talk: { label: '話して収める（対人5以上）', description: () => 'こじれが解け、人脈 +3' },
    },
  },
  regulars: {
    title: '常連客',
    body: () => '店に常連客がついた。',
    options: {
      cherish: { label: '大事にする', description: () => '現金 −50万Cr、評判 +0.3' },
      usual: { label: 'いつもどおり', description: () => '評判 +0.1' },
    },
  },
  competitor: {
    title: '近くに大きな店',
    body: () => '店の近くに大きな店ができた。',
    options: {
      compete: { label: '対抗する', description: () => '現金 −200万Cr。評判は守れる' },
      wait: { label: '様子を見る', description: () => '評判 −0.3' },
      close: { label: '店を閉める', description: () => '開店費の一部が戻る' },
    },
  },
  illness: {
    title: '入院',
    body: () => '体調を崩して入院した。',
    options: {
      rest: { label: '治療に専念する', description: () => '現金 −400万Cr、次の3年は仕事の稼ぎが半分' },
      work: { label: '働きながら治す', description: () => '長引いて医療費がかさむ。現金 −700万Cr' },
    },
  },
  accident: {
    title: '事故',
    body: () => '事故でけがをした。',
    options: {
      heal: { label: 'しっかり治す', description: () => '現金 −300万Cr、次の3年は仕事の稼ぎが半分' },
      rush: { label: '早く戻る', description: () => '現金 −150万Cr、次の6年は学習が身につかない' },
    },
  },
  scam: {
    title: 'うまい投資話',
    body: (x) => `知人から「必ず儲かる」投資話を持ちかけられた。求められた額は ${cr(x)}。`,
    options: {
      bite: { label: '乗る', description: (x) => `現金 −${cr(x)}` },
      refuse: { label: '断る', description: () => '何も起きない' },
      expose: { label: '見抜いて周りに知らせる（金融6以上）', description: () => '感謝され、人脈 +5' },
    },
  },
  care: {
    title: '親の介護',
    body: () => '親の物忘れが増え、介護が必要になった。',
    options: {
      self: { label: '自分で看る', description: () => '次の6年は仕事の稼ぎが 0.7 倍' },
      facility: { label: '施設に頼む', description: () => '現金 −800万Cr' },
      share: { label: 'きょうだいと分担する（対人5以上）', description: () => '現金 −300万Cr、次の3年は仕事の稼ぎが 0.85 倍' },
    },
  },
  inherit: {
    title: '遺産',
    body: (x) => `親戚の遺産 ${cr(x)} を受け継いだ。`,
    options: {
      take: { label: '受け取る', description: (x) => `現金 +${cr(x)}` },
      share: { label: '一部を家族に', description: (x) => `現金 +${cr(Math.floor(x / 2))}、人脈 +10` },
    },
  },
  side_hit: {
    title: '副業が話題に',
    body: () => '副業の仕事が話題になり、依頼が殺到している。',
    options: {
      continue: { label: '続ける', description: () => '次の6年は副業の稼ぎが 3 倍' },
      sell: { label: '権利を売る', description: () => '副業の年収の 4 年分を一度に受け取る' },
      independent: { label: '独立する（技術5以上）', description: () => '会社を辞めて独立する' },
    },
  },
  mentor: {
    title: '師との出会い',
    body: () => '講演で声をかけられた。弟子入りしないか、と。',
    options: {
      change: { label: '道を変える', description: () => '学んでいる能力 +2。次の6年は仕事の稼ぎが 0.6 倍' },
      decline: { label: '断る', description: () => '今の道を続ける' },
    },
  },
  home_deal: {
    title: '家を譲りたい',
    body: (x) => `知人が、家を ${cr(x)} で譲りたいと言っている。相場より3割安い。`,
    options: {
      buy: { label: '買う', description: (x) => `現金 −${cr(x)}、持ち家になる` },
      decline: { label: '断る', description: () => '今の住まいのまま' },
    },
  },
  shop_offer: {
    title: '店を継がないか',
    body: () => '引退する店主から、店を継がないかと言われた。',
    options: {
      take_over: { label: '継ぐ', description: () => '現金 −500万Cr で食堂を持つ（常連つき：評判 1.3）' },
      decline: { label: '断る', description: () => '今の暮らしのまま' },
    },
  },
  move_in: {
    title: '一緒に暮らす話',
    body: (x) => `交際相手と、一緒に暮らさないかという話が出た。相手の年収は ${cr(x)}。`,
    options: {
      live: { label: '一緒に暮らす', description: (x) => `生活費が 1.5 倍、相手の収入 年 ${cr(x)} が入る` },
      stay: { label: '今のままでいる', description: () => '交際を続ける' },
      part: { label: '別れる', description: () => '一人に戻る' },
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
}
