# ADR-0001: 技術スタック — TypeScript + React + Vite、エンジンは純粋TSで分離

## Status
Accepted（PoC 期間中。Prototype 0.1 完了時に再評価する）

## Date
2026-12-05

## Context

- 作るもの：1人用の経済・人生ローグライト。Prototype 0.01 はテキスト・数字・ボタンだけで 20〜80 歳を遊べる最小版（`docs/original-docs/CAPITAL_FRONTIER_handoff-memo.md` §14）。
- 将来の展開候補（すべて面白さ確認後）：
  - Steam（PC/Mac）
  - スマホ（短時間・非同期）
  - 友人 4 人対戦（共通画面＋スマホ）
  - 100 人規模の非同期シーズン（サーバー権威）
- 開発機は現在 Windows。近く Mac に移行予定。両方で同じ手順・同じ結果で開発できる必要がある。
- ユーザーの指示：ハーネステンプレートの既定（Laravel + Vue + MySQL）に縛られず、PoC の速さ・将来のプラットフォーム・Mac 移行を考え、汎用性と開発しやすさで選ぶ。

### 選定の基準（優先順）

1. 1 人で最短で「遊べる」まで行ける。
2. ゲームロジックを、将来のサーバー・デスクトップ・スマホで再利用できる。
3. Windows と macOS で差が出ない。ネイティブのツールチェーンや OS 固有の手順を要求しない。
4. 数値・表・文章中心の UI が作りやすい。グラフィックは後段（メモ §13）。
5. AI コーディング支援の精度が高い（情報量の多いエコシステム）。

## Decision

| 領域 | 採用 | 備考 |
|---|---|---|
| 言語 | **TypeScript**（7.x） | エンジン・UI・将来のサーバーまで 1 言語で通す |
| ゲームエンジン | **純粋な TypeScript**（`src/engine/`） | React・DOM・ブラウザ API・ネットワークに依存しない。`(state, action) → state` の関数 |
| UI | **React 19** | エンジンの状態を描画するだけの薄い層 |
| ビルド | **Vite 8** | 静的ファイルを出力。サーバー不要 |
| テスト | **Vitest 5** | Vite と設定を共有。Node 上でエンジンを直接テストする |
| Lint | **oxlint** | create-vite の既定。高速でネイティブバイナリは全 OS 分が lockfile に入る |
| 状態管理 | `useReducer` | エンジンの `applyAction` をそのまま reducer にする。専用ライブラリは入れない |
| 保存 | LocalStorage（0.1 以降） | 大きくなったら IndexedDB / JSON エクスポート |
| パッケージ管理 | **npm**（Node 22 LTS 同梱） | 追加インストール不要。`package-lock.json` をコミット |
| 公開 | 静的ホスティング | GitHub Pages / Cloudflare Pages 等。どれでも `dist/` を置くだけ |

### クロスプラットフォーム（Windows → Mac）のルール

- 改行は LF に固定する（`.gitattributes` の `* text=auto eol=lf` と `.editorconfig`）。このマシンは `core.autocrlf=true` なので、これがないと OS ごとに差分が反転する。
- Node のバージョンは `.nvmrc`（`22`）と `package.json` の `engines`（`>=22.12.0`）で固定する。Mac でも Windows でも使える **fnm** か **mise** を推奨する（どちらも `.nvmrc` を読める）。
- npm scripts に OS 固有コマンド（`rm -rf`、`set VAR=`、`cp`、PowerShell 構文）を書かない。必要になったら Node スクリプト（`scripts/*.mjs`）で書く。
- ファイル名・ディレクトリ名は ASCII のみにする。macOS では日本語ファイル名の Unicode 正規化（NFC/NFD）の差で Git が別ファイルと扱うことがある。引き継ぎメモを `docs/original-docs/CAPITAL_FRONTIER_handoff-memo.md` に改名したのもこのため。
- import のパスは実ファイルと大文字小文字まで一致させる。Windows と macOS の既定はどちらも大文字小文字を区別しないため、ずれていても手元では動き、Linux の CI やホスティングで初めて壊れる。
- `node_modules/` はコミットしない。Mac では必ず `npm ci` で入れ直す。`package-lock.json` には macOS 用（darwin-arm64 / darwin-x64）のネイティブバイナリ（rolldown・oxlint・TypeScript・lightningcss）が記録されていることを 2026-12-05 に確認済み。
- Claude Code の設定（`.claude/settings.json`）には OS 固有のフックを置かない。権限ルールは `Bash(...)` と `PowerShell(...)` の両方を書く。
- 絶対パス（`C:\...`、`/Users/...`）を設定・ドキュメント・コードに書かない。

## Rationale

### なぜ Web 技術（TS + React + Vite）か

- **エンジンの再利用が最大の理由**。純粋な TS のエンジンは、ブラウザ・Node（サーバー、CLI での自動プレイ／バランス検証 Bot）・Web Worker・デスクトップラッパー・モバイルラッパーのどこでもそのまま動く。将来の非同期対戦ではサーバーが権威を持つ必要がある（メモ §16）。同じコードをサーバーへ移せる。
- 数値・表・文章・ボタン中心の UI は、ゲームエンジンより HTML/CSS の方が速く作れる。
- インストール不要で、URL を送るだけで友人に試してもらえる（Alpha の完了条件「友人が説明なしで遊べる」に直結）。
- Windows と Mac でツールチェーンが同じ（Node だけ）。Xcode・Visual Studio・Rust・各エンジンのエディタが要らない。

### 採用しなかった代替案

| 案 | 長所 | 見送り理由 |
|---|---|---|
| **Godot 4**（GDScript / C#） | 2D/3D、PC・モバイル書き出し、無料・OSS | 表・数値中心の UI はかえって遅い。Web 書き出しは重い。ロジックを Node サーバーと共有しにくい。グラフィックや操作が必要になった時点で再評価（メモ §16） |
| **Unity**（C#） | 実績、全プラットフォーム | 0.01 には過剰。エディタが重い。サーバー側とロジックを共有するには別構成が要る |
| **Flutter**（Dart） | スマホ・デスクトップを 1 コードで書ける | Web のロジック共有・サーバー連携・AI 支援の情報量で TS に劣る。スマホ優先が確定してから検討 |
| **Vue 3**（UI のみ差し替え） | ユーザーが Laravel + Vue で慣れている | 有力な代替。React を選んだのは、引き継ぎメモの推奨と、エコシステム・AI 支援の情報量、React Native という選択肢が残るため。UI 層は薄くしてあるので、合わなければ Vue へ載せ替えるコストは小さい（エンジンは無関係） |
| **Svelte / Solid** | 軽量・記述量が少ない | 0.01 では差が出ない。情報量で React に劣る |
| **Next.js 等のフルスタック FW** | サーバーまで一体 | 0.01 はサーバー不要（メモ §14 の初期対象外）。静的出力の Vite の方が単純 |
| **Python（pygame 等）** | 書きやすい | ブラウザで配れない。サーバー以外の展開先と相性が悪い |
| **pnpm / Bun** | 速い | 追加インストールが要る。PoC では npm で十分。Bun は Windows での互換性に差が残る可能性がある |

### 将来のプラットフォーム展開の経路（今は作らない。導入条件を満たしたら別 ADR）

| 展開先 | 候補 | 導入条件・メモ |
|---|---|---|
| スマホ（まず） | レスポンシブ Web → **PWA** | Web 版のゲーム性を確認した後。コード追加は最小 |
| スマホ（ストア配布） | **Capacitor**（Web をネイティブアプリで包む） | iOS のビルドには Mac と Xcode が必須。Mac 移行はこの経路に有利 |
| PC / Steam | **Tauri 2**（軽量、Rust ツールチェーンが要る）または **Electron**（重いが Steam 連携の事例が多い） | Steam 展開を検討する時点で比較する。macOS 版のビルド・署名は Mac 上で行う |
| 友人対戦・非同期 | **Node.js + TypeScript** サーバー、HTTP API / WebSocket。`src/engine/` を共有 | 4 人対戦の検証時。サーバーが乱数状態と未来イベントを持ち、クライアントには渡さない |
| DB | PostgreSQL（必要なら Supabase 等） | アカウント・ランキングの永続化が必要になった時 |
| 演出・地図 | SVG / Canvas → 必要なら PixiJS / Phaser | 地図・都市の動的表現が価値を持つ時 |
| 大量シミュレーション | Web Workers / Node バッチ | Bot による大量プレイで UI が止まる時 |

## Consequences

### メリット
- `npm ci && npm run dev` だけで Windows でも Mac でも同じ環境が立つ。
- エンジンを Node 上の Vitest で直接テストでき、再現性（同一シード → 同一結果）を自動で検証できる。
- 展開先を後から選べる。エンジンを書き直さずに、Web → PWA → Capacitor / Tauri / サーバーへ広げられる。

### デメリット・リスク
- TypeScript 7 はネイティブ版コンパイラの新しいメジャー版。エディタ拡張や周辺ツールとの相性問題が出たら、`typescript` を 5.9 系に下げる（`package.json` の 1 行変更）。出た問題は `docs/ai-context/known-pitfalls.md` に記録する。
- ブラウザの LocalStorage は消える可能性があり、改ざんも容易。ランキングを始める前にサーバー権威へ移す必要がある（メモ §16）。
- 3D・リッチな演出が中心になった場合は、ゲームエンジンへの移行を再検討する。その場合もエンジンのロジックと仕様（`docs/rules.md`）は移植元として使える。

## Related
- `docs/original-docs/CAPITAL_FRONTIER_handoff-memo.md` §13, §16
- `docs/rules.md`（ゲームルール仮仕様）
- `docs/ai-context/common-commands.md`（Windows / Mac のセットアップ手順）
