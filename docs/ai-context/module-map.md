# module-map.md — どこに何があるか

> `src/` 以下は作成途中。ファイルを追加・移動したらこの表も更新する。

## アプリケーション

| パス | 役割 | 注意 |
|---|---|---|
| `src/engine/` | ゲームエンジン（型・乱数・世界生成・行動・時間進行・経済・イベント・スコア） | React・DOM・`window`・`localStorage`・`Math.random()` を使わない。入力検証と資金チェックはすべてここで行う |
| `src/data/` | 国家・出生・業種・職業・イベントの設定データ | 数値はコードに埋め込まずここに寄せる。値の正は `docs/rules.md` |
| `src/ui/` | React コンポーネント（画面・パネル） | 表示だけ。ゲームのルールを書かない |
| `src/storage/` | 保存アダプタ（0.1 以降） | エンジンからは呼ばない |
| `src/App.tsx` | 画面の切り替えと `useReducer` | — |
| `src/main.tsx` / `src/index.css` | エントリポイント / 最小のベース CSS | — |
| `tests/` | Vitest のテスト（主にエンジン） | `*.test.ts` |
| `public/` | 静的ファイル（favicon） | — |

依存の向き：`ui` → `engine` ← `data`。`engine` は `ui` / `storage` を import しない。

## 設定

| パス | 役割 |
|---|---|
| `package.json` / `package-lock.json` | 依存とスクリプト。lockfile は必ずコミット |
| `vite.config.ts` | Vite と Vitest の設定 |
| `tsconfig*.json` | TS 設定（`app` = src と tests、`node` = vite.config） |
| `.oxlintrc.json` | Lint 設定 |
| `scripts/vitest.mjs` | `npm test` の起動ラッパー。Windows のドライブ文字の大小を正規化する（known-pitfalls） |
| `scripts/check-ui.mjs` | UI ルールの静的チェック（`npm run check:ui`、bd） |
| `scripts/gen-images.mjs` / `scripts/images.json` | 画像生成（`npm run images`、既定は試し運転。ADR-0003、bd） |
| `scripts/ui-shots.mjs` | 画面のスクリーンショット（`npm run shots`、bd） |
| `scripts/contact-sheet.mjs` | 画像の一覧（`npm run images:sheet`、bd） |
| `scripts/check-head.mjs` | 最新コミットだけの検査（`npm run check:head`、f1）。一時 worktree の node_modules リンクは先に外してから消す |
| `public/images/` | 生成済みの画像（WebP、400 KB 以下、`alt` 必須） |
| `.gitattributes` / `.editorconfig` / `.nvmrc` | Windows / Mac 両対応（改行 LF、Node 22） |

## ドキュメント

| パス | 役割 |
|---|---|
| `PLAN.md` | 開発計画・フェーズ・完了条件・作業体制 |
| `BACKGROUND.md` | 企画背景・方針・位置づけ |
| `docs/original-docs/` | ユーザーが持ち込んだ一次資料（`CAPITAL_FRONTIER_handoff-memo.md` マスターメモ、`CAPITAL_FRONTIER_idea-bank.md` 補足アイデアバンク）。一覧は README。参照のみ、編集しない |
| `docs/rules.md` | Prototype 0.01 のゲームルール仮仕様（**実装の正**） |
| `docs/backlog.md` | 作業順のバックログ |
| `docs/playtest-log.md` | プレイテストの記録（面白さの検証結果） |
| `docs/research/` | 競合・参考作品の調査（参考資料、確定仕様ではない） |
| `docs/adr/` | 意思決定記録 |
| `docs/ai-context/` | AI 向けの要約層（このディレクトリ） |
| `CLAUDE.md` / `.claude/` | Claude Code 向けのルール・設定 |
