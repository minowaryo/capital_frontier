# CLAUDE.md

## Project

- **Project name**: CAPITAL FRONTIER（仮称）— 経済・人生ローグライト
- **Phase**: PoC / Prototype 0.01（1 人用・テキストとボタンだけで 20〜80 歳を 1 周）
- **Stack**: TypeScript + React + Vite + Vitest（エンジンは純粋な TS）。選定理由は `docs/adr/ADR-0001-tech-stack.md`
- **Platform**: ブラウザ（静的ホスティング）。開発機は Windows → Mac 移行予定。両対応が必須
- **Repository**: https://github.com/minowaryo/capital_frontier.git（公開。HTTPS で接続する）

このファイルと `.claude/` は、ユーザーの AI 駆動開発ハーネステンプレートから PoC に必要な部分だけを取り込んで作った。

## Read first（毎セッション）

1. `docs/ai-context/project-summary.md` — 全体像
2. `docs/ai-context/glossary.md` — 用語（コード上の ID と画面の名前）
3. `docs/ai-context/module-map.md` — どこに何があるか
4. `PLAN.md` — 現在のフェーズ・完了条件・**作業体制（複数セッションの担当ファイル）**

## Read when relevant（タスク別）

| タスク | 読むもの |
|---|---|
| ゲームのルール・数値の実装や変更 | `docs/rules.md`（実装の正）。変更は rules.md を先に直す |
| 企画の意図・背景を確かめる | `BACKGROUND.md`、一次資料 `docs/original-docs/`（一覧は同フォルダの README。参照のみ。編集しない） |
| 次に何を作るか | `docs/backlog.md` |
| 新しいアイデアの発散 | まず `docs/superpowers/plans/2026-12-05-idea-bank-coverage.md`（idea-bank の各案が今どこで扱われているかの台帳。叩き台を書いたら該当行も直す）と `docs/superpowers/plans/2026-12-05-roadmap-priorities.md`（どの段階に入るか）。発散は Superpowers の `brainstorming`（使い方は `.claude/rules/00-poc.md`）、参考に `docs/original-docs/CAPITAL_FRONTIER_idea-bank.md`（企画者の発想素材）と `docs/research/` |
| 遊んだ感想・面白さの検証 | `docs/playtest-log.md` |
| エンジン・UI のコードを書く | `.claude/rules/15-frontend.md` |
| テストを書く・実行する | `.claude/rules/30-testing.md`、`docs/ai-context/common-commands.md` |
| コマンド操作・環境構築（Win / Mac） | `docs/ai-context/common-commands.md` |
| ライブラリ追加・構成やプラットフォームの判断 | `docs/adr/` を読み、判断したら ADR を追加 |
| エラー・ライブラリ固有の詰まり | `docs/ai-context/known-pitfalls.md`（解決したら追記） |

## 改善の回し方（アイデアとレビューを、アプリの改善につなげる）

2026-12-05 ユーザーの依頼：「出したアイデアを idea-bank も含めてまとめ、レビューの情報を元にアプリ自体を改善していく。仕組みがなければ用意して進める」。叩き台を実装より先に積み上げない（プレイテスト #2 の教訓）。

| 入口 | 受けたセッションがすること | 置き場所 |
|---|---|---|
| ユーザーのアイデア | 1 行で記録し、扱い（済／実装中／計画／叩き台／候補）を付ける。今の実装範囲に入るなら担当（エンジン 74・画面 bd・仕様 77）に回す | `docs/superpowers/plans/2026-12-05-idea-bank-coverage.md` §4 |
| レビューの指摘（プレイテスト、画面の確認、Fable のレビュー） | 1 行ずつ「出どころ・中身・担当・状態」で記録する。直したら状態を変える | `docs/backlog.md`（77） |

1 つの区切り（実装のまとまり）ごとに、次の順で回す。

1. 担当が実装してコミットする。
2. `npm run check:head` と `npm run shots` で、壊れていないか・画面が崩れていないかを確かめる（f1）。
3. 74 と bd の区切りがそろったら、Fable 5.2 のサブエージェントでレビューする。観点は、直前のプレイテストの不満が遊んで解消しているか（f1）。
4. 指摘を `docs/backlog.md` に積み、担当が直す。
5. ユーザーが遊び、感想を `docs/playtest-log.md` に記録する（77）。不満は 4 へ、新しいアイデアは台帳へ戻す。

## Rules

- 詳細は `.claude/rules/`：
  - `00-poc.md`：PoC の進め方、適用しないグローバルルール、PoC 版 Gate、Superpowers との関係、Git
  - `15-frontend.md`：エンジンと UI のルール
  - `30-testing.md`：テスト方針
- グローバルの `10-laravel.md` / `15-vue.md` / `20-mysql.md` はこのプロジェクトには**適用しない**。
- Explore → Plan → Implement → Test の順で進める。スコープ外のファイルを触らない。
- エンジン（`src/engine/`）は純粋な TS。React・DOM・ブラウザ API・`Math.random()` を使わない。
- 新機能は「予測・育成・再挑戦」のどれを強めるかで判断する。初期対象外（`PLAN.md`）を作り込まない。
- 「動いた」と言う前に `npm run check` を通す。画面の変更は実際に起動して確かめる。
- Windows / Mac 両対応：改行 LF、ASCII のファイル名、npm scripts に OS 固有コマンドを書かない（ADR-0001）。
- `git push` はユーザーの明示指示があるまで行わない。force push はしない。複数セッション並行中は自分の担当ファイルだけを `git add <path>` する。
