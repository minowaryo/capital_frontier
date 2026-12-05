# PLAN.md — 開発計画

最終更新：2026-12-05
原典：[docs/original-docs/CAPITAL_FRONTIER_handoff-memo.md](docs/original-docs/CAPITAL_FRONTIER_handoff-memo.md)（§14〜§18）

## 方針

**Make it playable → Make it fun → Make it replayable → Make it beautiful.**

- 最初のコミットから「最後まで遊べる状態」を維持する。1つ機能を足したら1回遊ぶ。
- 経済エンジンは UI・ブラウザAPI・ネットワークに依存しない純粋な TypeScript とし、UI と分離する。
- 仕様は [docs/rules.md](docs/rules.md) を正とする。仕様変更は rules.md を先に更新してから実装する。
- 仮仕様を確定要件と混同しない。不明点は最小の合理的仮定を明記して進める。

## 技術スタック（案）

Vite + React + TypeScript、Vitest、状態は useReducer、保存は LocalStorage（0.1以降）。静的ホスティング。選定理由は ADR-0001（docs/adr/）に記録予定。

## フェーズ

| フェーズ | 内容 | 完了条件 |
|---|---|---|
| Prototype 0.01（完了 2026-12-05） | 1人用・テキストとボタンのみ。国家3・出生3・能力3・職業4・株4業種・景気・イベント12種（前兆→続報→結果）。20〜80歳、3年×20ターン | 自分で開始から80歳まで1回遊べる。「もう一度」で新しい世界を作れる（達成。初回プレイの感想は docs/playtest-log.md #1） |
| **Prototype 0.02**（現在） | 持ち時間の配分、能力ごとの役割、役職と2能力の職、時代の流れと個人イベント（失業・引き抜き）、手数料、中間目標と4軸の結果、国の情景とタイトルの画像4枚。仕様は docs/rules.md | 「1つの能力を上げ切って株を買えば終わり」にならず、時間の使い方と社会の変化で人生が分かれる。ユーザーが2回目を自分から始めたくなる。仕上げとして、あなたへの影響・時代の流れの常時表示・株の行の関係する前兆を画面に出し、ユーザーのプレイテスト #2 を行う |
| Prototype 0.03a〜d | 人生のシステム（2026-12-05 ユーザー承認。叩き台は docs/superpowers/specs/2026-12-05-life-system-framework.md）。a 山と谷（転機と前触れ、健康・心の余裕、持ち時間12時間・6区分、結果を幸せの4本柱に）＋**縁のある人3人**（親・幼なじみ・同期が出来事の登場人物になる。npc-relationships.md）→ b 暮らしと賭け（生活水準・地域・縁・宝くじ・レース・出資）＋**慣習**（暮らしの明細・付き合いの選択。customs-and-culture.md）→ c 人と深さ（出会い・パートナー・介護・**死別**・特技・衰え。死別は主に親で、静かに入れ、縁のある人の記憶として残す。2026-12-05 ユーザー決定、入れ方は npc-relationships.md §4.1）→ d 生き方の広がり（価値観・子ども・孫・持ち家・土地・創作・気に入った土地）。各段階で rules.md を先に書き、終わりにユーザーが1回遊ぶ。順番の根拠は docs/superpowers/plans/2026-12-05-roadmap-priorities.md（優先順位はユーザーが f1 に委任） | 「あの出来事で人生が変わった」と言える。家族と生きた人生・土地に根を下ろした人生・自由に創った人生が、どれも良い人生に見える |
| Prototype 0.1 | 能力の手動配分、出生6種＋才能、土地と家賃、転職・情報収集、イベント10〜20種、資産推移グラフ、セーブ。**世界の筋書き**（60年がどんな時代かを開始時に1つ選び、出来事の出方と時代の転換の予定を変える。結果画面で明かす）と**図鑑**（出来事・時代・生まれ・称号・年表。知識だけ持ち越し、能力と資金は持ち越さない。保存はセーブと同じ LocalStorage）。2026-12-05 ユーザー採用、叩き台は docs/superpowers/specs/2026-12-05-world-depth-framework.md §2.2・§2.5。土台は**架空の通史（年表）**（叩き台・ユーザー確認待ち：docs/superpowers/specs/2026-12-05-world-history-timeline.md）。国は1つの人生で1つのまま、他国はニュースに「海外」として出るだけ（2026-12-05 ユーザー承認） | ニュースを見て予測し、資産や能力を育てることが楽しい。前回と違う時代を生きたと分かり、図鑑を埋めたくなる |
| Prototype 0.2 | 複数目標・称号・人生履歴の充実、バランス調整用Bot | デバッグ目的でなく自発的に5回遊ぶ。異なる戦略を試したくなる |
| Alpha | 説明なしで遊べるUI | 友人が説明なしで遊び、自発的に再プレイする |
| Beta | バランス調整 | 一つの戦略が絶対最強にならず、複数の勝ち筋がある |

その先（CPU、ランキング、4人対戦、非同期対戦）は先行段階の面白さが確認できてから検討する。

## Prototype 0.01 の実装対象

- [ ] 開発環境：Vite + React + TS、Vitest、Mac/Windows 両対応の設定
- [ ] エンジン：シード付きPRNG（世界用・個人用を分離）、createGame、applyAction、時間進行（rules.md §8 の処理順）
- [ ] 経済：給与・年金・生活費・負債利息、株価更新、配当、景気遷移
- [ ] イベント：前兆→続報→結果（リード1〜2ターン）
- [ ] UI：1画面（状態・ニュース・市場・行動ボタン）＋開始画面（国家・出生の説明）＋結果画面
- [ ] テスト：rules.md §13 の不変条件
- [ ] 1回通しでプレイし、[docs/playtest-log.md](docs/playtest-log.md) に記録

## 初期対象外

オンライン対戦、認証、サーバーDB、課金、100人市場、3D、キャラクター画像、宇宙、複雑な政治・経営、生成AI、複雑な寿命・家族、豊富な職業。

- 例外（2026-12-05 ユーザー決定）：世界観と楽しさを伝えるため、**静止画を入れる**。国の情景3枚とタイトル1枚から始め（生成済み）、社会イベント・人生の転機・暮らしの場面・結果画面に広げる。
  - 生成：OpenAI の画像生成を手元のスクリプト（scripts/gen-images.mjs、bd 担当）で実行。上限は**金額で管理**する：当面の累計 **3,000 円**まで（2026-12-05 ユーザー決定「ケチらなくていい」。1 万円までは使ってよい範囲だが、3,000 円に近づいたら報告して次の枠を確かめる）。枚数の上限（当初 8 枚 → 40 枚）は外す。1回最大4枚、生成済みはスキップ、既定は試し運転（API を呼ばない）、採用前にコンタクトシートで統一感を確かめる、は続ける。累計は `npm run images -- --usage` で確認する（4枚で約25円、2026-12-05 時点）。
  - 配置：public/images/ の静的ファイル。ゲーム実行中に API は呼ばない。
  - 主人公：**後ろ姿・シルエット・手元だけ**で描く。顔・性別・年齢以外の外見の特徴が分かる描き方はしない（rules.md §3.0 A3）。
  - 動画、ゲーム内の文章生成などその他の生成 AI は引き続き対象外。

## 成果指標

最重要KPIは**自発的リプレイ率**（報酬や義務感でなく、もう一度始めたか）。初期は割合より本人・友人の実際の行動と感想を記録する。

## 作業体制（2026-12-05 時点）

複数の Claude Code セッションで並行作業。相手の担当ファイルは編集せず、変更依頼はセッション間メッセージで行う。

| セッション | 担当ファイル |
|---|---|
| ユーザー | docs/original-docs/**（一次資料。AI は参照のみ。編集・削除・新規作成はユーザーの明示指示がある場合だけ） |
| 77 | PLAN.md, BACKGROUND.md, README.md, .gitignore, docs/**（original-docs・ai-context・adr・research・design を除く） |
| f1 | package.json・ビルド/TS設定・index.html、CLAUDE.md、.claude/**、.gitattributes、.editorconfig、.nvmrc、docs/ai-context/**、docs/adr/**、docs/research/** |
| 74 | src/**（engine, data, storage。ui・App.tsx・index.css を除く）、tests/** |
| bd | 世界観の整理（叩き台は docs/superpowers/specs/ に置き、採用分は 77 が rules.md に反映）、UI/UX（src/ui/**、src/App.tsx、src/index.css、public/images/**、docs/design/**、scripts/check-ui.mjs、scripts/gen-images.mjs、scripts/ui-shots.mjs、scripts/images.json）。UI のルールは docs/design/ui-guidelines.md。ゲームのルール・表示ルールの正は引き続き rules.md |
| 共有 | docs/superpowers/**（brainstorming の設計メモ・計画。誰でも追加可。採用内容は docs/rules.md か ADR に反映して初めて正） |

`git push` はユーザーの明示指示があるまで行わない。
